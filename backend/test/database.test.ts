// the rules the database itself enforces, even if the app code had a bug
import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Resident, Residence, Vote } from '../src/models';
import { applyValidators, renameCollections, syncIndexes } from '../src/db/schema';
import { api, createResidence, fileReport, joinWithCode, signUp } from './helpers';

const raw = (name: string) => mongoose.connection.collection(name);
const now = () => ({ createdAt: new Date(), updatedAt: new Date() });

describe('database constraints', () => {
  it('users must have a bcrypt hash, not a plain password', async () => {
    await expect(
      raw('users').insertOne({ name: 'Plain Text', email: 'plain@test.dev', password: 'hunter2', systemRole: 'user', ...now() }),
    ).rejects.toThrow(/validation/i);
  });

  it('system roles are limited to user / superuser', async () => {
    await expect(
      raw('users').insertOne({ name: 'Bad Role', email: 'role@test.dev', password: '$2b$10$abcdefghijklmnopqrstuv', systemRole: 'god', ...now() }),
    ).rejects.toThrow(/validation/i);
  });

  it('one active residence per user', async () => {
    const a = await signUp();
    const { residence: first } = await createResidence(a, 'Constraint One');
    const { residence: second } = await createResidence(await signUp(), 'Constraint Two');
    await expect(
      Resident.create({ user: a.id, residence: second._id, role: 'resident', status: 'active', joinedAt: new Date() }),
    ).rejects.toThrow(/duplicate key/i);
    expect(first._id).not.toBe(second._id);
  });

  it('residence names are unique ignoring case and spacing', async () => {
    const existing = await Residence.findOne().lean();
    await expect(
      raw('residences').insertOne({ ...existing, _id: new mongoose.Types.ObjectId(), slug: 'other-slug', inviteCode: 'OTHERCODE' }),
    ).rejects.toThrow(/duplicate key/i);
  });

  it('one vote per user per report', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Vote Residence');
    const voter = await signUp();
    await joinWithCode(voter, residence.inviteCode);
    const report = await fileReport(owner);
    await api().post(`/api/reports/${report._id}/upvote`).set(voter.auth);
    await expect(Vote.create({ user: voter.id, report: report._id, residence: residence._id })).rejects.toThrow(/duplicate key/i);
  });

  it('report status must be one of the known values', async () => {
    const owner = await signUp();
    await createResidence(owner, 'Status Residence');
    const report = await fileReport(owner);
    await expect(
      raw('reports').updateOne({ _id: new mongoose.Types.ObjectId(report._id) }, { $set: { status: 'done-ish' } }),
    ).rejects.toThrow(/validation/i);
  });
});

describe('renamed collections', () => {
  it('old "memberships" data moves to "residents" when migrating', async () => {
    await raw('residents').drop().catch(() => {});
    await raw('memberships').insertOne({ user: new mongoose.Types.ObjectId(), residence: new mongoose.Types.ObjectId(), role: 'resident', status: 'left', ...now() });
    await renameCollections(() => {});
    const names = (await mongoose.connection.db!.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
    expect(names).toContain('residents');
    expect(names).not.toContain('memberships');
    expect(await raw('residents').countDocuments({ status: 'left' })).toBe(1);
    // put the validators and indexes back for anything that runs after this
    await applyValidators(() => {});
    await syncIndexes(() => {});
  });

  it('a category has to say whether it is approved', async () => {
    await expect(raw('categories').insertOne({ name: 'No Status', slug: 'no-status', isActive: true, ...now() })).rejects.toThrow(/validation/i);
  });
});
