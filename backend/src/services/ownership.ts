// residence ownership. there's always exactly one owner, and it only changes in here
import { trusted, type ClientSession, type Types } from 'mongoose';
import { withTransaction } from '../config/db';
import { Membership, Residence } from '../models';
import { HttpError, notFound } from '../utils/HttpError';

// new owner, old one becomes admin. demote first or the unique index complains
export async function setOwner(residenceId: Types.ObjectId | string, membershipId: Types.ObjectId | string, session: ClientSession) {
  const next = await Membership.findOne({ _id: membershipId, residence: residenceId, status: 'active' }).session(session);
  if (!next) throw notFound('Member');
  await Membership.updateMany(
    { residence: residenceId, role: 'owner', status: 'active', _id: trusted({ $ne: next._id }) },
    { $set: { role: 'admin' } },
    { session },
  );
  next.role = 'owner';
  await next.save({ session });
  await Residence.updateOne({ _id: residenceId }, { $set: { owner: next.user } }, { session });
}

// owner is leaving: oldest admin takes over, else oldest resident. nobody left = refused
export async function handOverOwnership(userId: Types.ObjectId | string, session: ClientSession) {
  const owned = await Membership.find({ user: userId, role: 'owner', status: 'active' }).session(session);
  for (const m of owned) {
    const successor =
      (await Membership.findOne({ residence: m.residence, status: 'active', role: 'admin', user: trusted({ $ne: m.user }) })
        .sort({ joinedAt: 1, _id: 1 })
        .session(session)) ??
      (await Membership.findOne({ residence: m.residence, status: 'active', role: 'resident', user: trusted({ $ne: m.user }) })
        .sort({ joinedAt: 1, _id: 1 })
        .session(session));
    if (!successor) throw new HttpError(409, 'This account is the only member of its residence, so there is nobody to hand it to');
    await setOwner(m.residence, successor._id, session);
  }
  return owned.length;
}

// for old data without residences.owner. empty residences are only reported, not deleted
export async function backfillOwners() {
  const result = { filled: 0, promoted: 0, ownerless: [] as string[] };
  const residences = await Residence.find().select('name owner').lean();
  for (const r of residences) {
    const current = await Membership.findOne({ residence: r._id, role: 'owner', status: 'active' }).select('user').lean();
    if (current) {
      if (!r.owner || !r.owner.equals(current.user)) {
        await Residence.updateOne({ _id: r._id }, { $set: { owner: current.user } });
        result.filled++;
      }
      continue;
    }
    const next =
      (await Membership.findOne({ residence: r._id, status: 'active', role: 'admin' }).sort({ joinedAt: 1, _id: 1 }).lean()) ??
      (await Membership.findOne({ residence: r._id, status: 'active' }).sort({ joinedAt: 1, _id: 1 }).lean());
    if (!next) {
      result.ownerless.push(r.name);
      continue;
    }
    await withTransaction((session) => setOwner(r._id, next._id, session));
    result.promoted++;
  }
  return result;
}
