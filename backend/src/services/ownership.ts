// who owns a residence. every residence has exactly one owner:
// residences.owner is required by the validator, one_owner_per_residence stops a second
// owner membership, and both are only ever changed here inside a transaction
import { trusted, type ClientSession, type Types } from 'mongoose';
import { withTransaction } from '../config/db';
import { Membership, Residence } from '../models';
import { HttpError, notFound } from '../utils/HttpError';

// make this member the owner. the old owner becomes an admin and residences.owner follows.
// demote first: one_owner_per_residence won't allow two owners even for a moment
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

// someone who owns a residence is leaving it for good (e.g. becoming the platform account).
// the longest-serving admin takes over, otherwise the longest-serving resident.
// a residence with nobody else in it can't be left ownerless, so that's refused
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

// db:migrate: fill residences.owner for older data. residences with an owner membership
// copy it, ones without get the next member promoted. a residence nobody belongs to
// is only reported, deleting it is left to a person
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
