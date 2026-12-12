// every residence always has exactly one owner
import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { withTransaction } from '../src/config/db';
import { Membership, Residence, User } from '../src/models';
import { ensureSuperuser } from '../src/services/auth.service';
import { backfillOwners } from '../src/services/ownership';
import { createResidence, freshSpot, joinWithCode, registerAs, signUp } from './helpers';

const raw = (name: string) => mongoose.connection.collection(name);
const quietly = async <T>(work: () => Promise<T>) => {
  const [log, warn] = [console.log, console.warn];
  console.log = console.warn = () => {};
  try {
    return await work();
  } finally {
    [console.log, console.warn] = [log, warn];
  }
};

function residenceDoc(name: string, extra: Record<string, unknown> = {}) {
  const id = new mongoose.Types.ObjectId();
  const { lng, lat } = freshSpot();
  return {
    _id: id,
    name,
    nameKey: name.toLowerCase().replace(/[^a-z0-9]/g, ''),
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    description: '',
    location: { type: 'Point', coordinates: [lng, lat] },
    radiusMeters: 300,
    inviteCode: `CODE${id.toString().slice(-6).toUpperCase()}`,
    verified: false,
    createdBy: new mongoose.Types.ObjectId(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...extra,
  };
}

describe('the database enforces an owner', () => {
  it('rejects a residence with no owner', async () => {
    await expect(raw('residences').insertOne(residenceDoc('No Owner Here'))).rejects.toThrow(/validation/i);
  });

  it('rejects a second active owner in the same residence', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Single Owner Hall');
    const other = await signUp();
    await joinWithCode(other, residence.inviteCode);
    await expect(
      Membership.updateOne({ user: other.id, residence: residence._id }, { $set: { role: 'owner' } }),
    ).rejects.toThrow(/duplicate key/i);
  });

  it('a failed hand-over leaves nothing half done', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Rollback Residence');
    await expect(
      withTransaction(async (session) => {
        await Membership.updateOne({ user: owner.id, residence: residence._id }, { $set: { role: 'admin' } }, { session });
        throw new Error('stop halfway');
      }),
    ).rejects.toThrow('stop halfway');
    expect((await Membership.findOne({ user: owner.id }).lean())?.role).toBe('owner');
  });
});

describe('backfill for older data', () => {
  it('promotes the longest-serving member and reports empty ones', async () => {
    const early = await signUp();
    const late = await signUp();
    const withMembers = residenceDoc('Old Data Lodge');
    const empty = residenceDoc('Empty Old Lodge');
    await raw('residences').insertMany([withMembers, empty], { bypassDocumentValidation: true });
    await Membership.create([
      { user: early.id, residence: withMembers._id, role: 'resident', status: 'active', joinedAt: new Date(Date.now() - 10_000) },
      { user: late.id, residence: withMembers._id, role: 'resident', status: 'active', joinedAt: new Date() },
    ]);

    const result = await backfillOwners();
    expect(result.promoted).toBe(1);
    expect(result.ownerless).toContain('Empty Old Lodge');
    expect((await Residence.findById(withMembers._id).lean())?.owner?.toString()).toBe(early.id);
    expect((await Membership.findOne({ user: early.id }).lean())?.role).toBe('owner');

    await raw('residences').deleteOne({ _id: empty._id });
  });
});

describe('when the configured admin email owns a residence', () => {
  it("isn't promoted while it's the only member, then hands over once someone joins", async () => {
    // somebody signs up with the email in SEED_ADMIN_EMAIL before the platform account exists
    await User.deleteMany({ systemRole: 'superuser' });
    const adminToBe = await registerAs('Admin To Be', process.env.SEED_ADMIN_EMAIL!);
    const { residence } = await createResidence(adminToBe, 'Hand Over Hall');

    await quietly(() => ensureSuperuser());
    expect((await User.findById(adminToBe.id).lean())?.systemRole).toBe('user');
    expect((await Residence.findById(residence._id).lean())?.owner?.toString()).toBe(adminToBe.id);

    const next = await signUp('Next In Line');
    await joinWithCode(next, residence.inviteCode);
    await quietly(() => ensureSuperuser());

    expect((await User.findById(adminToBe.id).lean())?.systemRole).toBe('superuser');
    expect(await Membership.countDocuments({ user: adminToBe.id })).toBe(0);
    expect((await Residence.findById(residence._id).lean())?.owner?.toString()).toBe(next.id);
    expect((await Membership.findOne({ user: next.id }).lean())?.role).toBe('owner');
  });
});
