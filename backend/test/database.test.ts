// the rules the database itself enforces, even if the app code had a bug
import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Membership, Residence, Vote } from '../src/models';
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
      Membership.create({ user: a.id, residence: second._id, role: 'resident', status: 'active', joinedAt: new Date() }),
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
