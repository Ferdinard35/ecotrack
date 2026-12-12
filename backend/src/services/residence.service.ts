import { trusted, Types, type ClientSession } from 'mongoose';
import { withTransaction } from '../config/db';
import { RESIDENCE_LIMITS, type ResidenceRole } from '../constants';
import { Category, Resident, Residence, User, generateInviteCode, nameKeyOf, slugify } from '../models';
import { HttpError, forbidden, notFound } from '../utils/HttpError';
import { escapeRegex } from '../utils/validate';
import { residenceSummary, sessionFor, type AuthUser } from './auth.service';
import { setOwner } from './ownership';

export interface Coords {
  lng: number;
  lat: number;
}

const isDuplicateKey = (err: unknown) => (err as { code?: number })?.code === 11000;

// haversine, metres
export function distanceMeters(a: Coords, b: Coords): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// levenshtein, for "nearly the same name"
function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

// active members per residence
export async function residentCounts(ids: Types.ObjectId[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await Resident.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { residence: { $in: ids }, status: 'active' } },
    { $group: { _id: '$residence', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id.toString(), r.count]));
}

function publicResidence(r: Parameters<typeof residenceSummary>[0] & { location: { coordinates: number[] } }) {
  const [lng, lat] = r.location.coordinates;
  return { ...residenceSummary(r), location: { lng, lat } };
}

// discovery

// nearest first
export async function nearby(point: Coords) {
  const rows = await Residence.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [point.lng, point.lat] },
        distanceField: 'distance',
        maxDistance: RESIDENCE_LIMITS.nearbyDistance,
        spherical: true,
      },
    },
    { $limit: 20 },
  ]);
  const counts = await residentCounts(rows.map((r) => r._id));
  return rows.map((r) => ({
    ...publicResidence(r),
    distanceMeters: Math.round(r.distance),
    inside: r.distance <= r.radiusMeters,
    residentCount: counts.get(r._id.toString()) ?? 0,
  }));
}

export async function search(q: string) {
  const rows = await Residence.find({ name: trusted({ $regex: escapeRegex(q), $options: 'i' }) })
    .sort({ verified: -1, name: 1 })
    .limit(20)
    .lean();
  const counts = await residentCounts(rows.map((r) => r._id));
  return rows.map((r) => ({ ...publicResidence(r), residentCount: counts.get(r._id.toString()) ?? 0 }));
}

// anything within 200 m, or a name that matches once case and spaces are ignored (a typo or two allowed)
export async function findDuplicates(name: string, point?: Coords, excludeId?: string) {
  const key = nameKeyOf(name);
  const found = new Map<string, { residence: ReturnType<typeof publicResidence>; reasons: string[] }>();
  const add = (r: Parameters<typeof publicResidence>[0], reason: string) => {
    const id = r._id.toString();
    if (id === excludeId) return;
    const entry = found.get(id) ?? { residence: publicResidence(r), reasons: [] };
    if (!entry.reasons.includes(reason)) entry.reasons.push(reason);
    found.set(id, entry);
  };

  if (point) {
    const close = await Residence.find({
      location: trusted({
        $near: {
          $geometry: { type: 'Point', coordinates: [point.lng, point.lat] },
          $maxDistance: RESIDENCE_LIMITS.duplicateDistance,
        },
      }),
    })
      .limit(10)
      .lean();
    for (const r of close) add(r, 'nearby');
  }

  if (key.length > 0) {
    // narrow down with the nameKey index, then compare
    const prefix = escapeRegex(key.slice(0, Math.min(3, key.length)));
    const candidates = await Residence.find({ nameKey: trusted({ $regex: `^${prefix}` }) }).limit(200).lean();
    const tolerance = key.length >= 8 ? 2 : key.length >= 5 ? 1 : 0;
    for (const r of candidates) {
      if (r.nameKey === key || levenshtein(r.nameKey, key) <= tolerance) add(r, 'similar name');
    }
  }

  // $in inside an aggregation doesn't cast strings
  const counts = await residentCounts([...found.keys()].map((id) => new Types.ObjectId(id)));
  return [...found.entries()].map(([id, d]) => ({ ...d.residence, reasons: d.reasons, residentCount: counts.get(id) ?? 0 }));
}

export async function previewInvite(code: string) {
  const r = await Residence.findOne({ inviteCode: code.toUpperCase() }).lean();
  if (!r) throw new HttpError(404, 'This invite link is not valid. It may have been replaced by a new one.');
  const counts = await residentCounts([r._id]);
  return { ...residenceSummary(r), residentCount: counts.get(r._id.toString()) ?? 0 };
}

// joining

// the platform account manages residences from the console, it never joins one
function assertCanJoin(user: AuthUser) {
  if (user.systemRole === 'superuser') {
    throw forbidden('This account can’t join or create a residence');
  }
}

async function assertNoActiveMembership(userId: string, session?: ClientSession) {
  const active = await Resident.findOne({ user: userId, status: 'active' })
    .session(session ?? null)
    .populate<{ residence: { name: string } | null }>('residence', 'name')
    .lean();
  if (active) {
    throw new HttpError(409, `You already live in ${active.residence?.name ?? 'a residence'}. Leave it first.`);
  }
}

// reuses the old membership row if there is one
async function activate(userId: string, residenceId: Types.ObjectId | string, role: ResidenceRole, session: ClientSession) {
  // drop any other pending request
  await Resident.deleteMany({ user: userId, status: 'pending', residence: trusted({ $ne: residenceId }) }, { session });
  await Resident.updateOne(
    { user: userId, residence: residenceId },
    { $set: { role, status: 'active', joinedAt: new Date() } },
    { upsert: true, session },
  );
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name).slice(0, 50) || 'residence';
  let slug = base;
  for (let n = 2; await Residence.exists({ slug }); n++) slug = `${base}-${n}`;
  return slug;
}

function duplicateError(duplicates: Awaited<ReturnType<typeof findDuplicates>>) {
  return new HttpError(409, 'This residence already exists', { code: 'DUPLICATE_RESIDENCE', duplicates });
}

// no "create anyway": a near-identical name or a centre within 200 m is refused
export async function createResidence(
  input: { name: string; description?: string; lng: number; lat: number; radiusMeters: number },
  user: AuthUser,
) {
  assertCanJoin(user);
  await assertNoActiveMembership(user.id);
  const duplicates = await findDuplicates(input.name, { lng: input.lng, lat: input.lat });
  if (duplicates.length) throw duplicateError(duplicates);

  const slug = await uniqueSlug(input.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await withTransaction(async (session) => {
        await assertNoActiveMembership(user.id, session);
        const [residence] = await Residence.create(
          [
            {
              name: input.name,
              nameKey: nameKeyOf(input.name),
              slug,
              description: input.description ?? '',
              location: { type: 'Point', coordinates: [input.lng, input.lat] },
              radiusMeters: input.radiusMeters,
              inviteCode: generateInviteCode(),
              createdBy: user.id,
              owner: user.id,
            },
          ],
          { session },
        );
        await activate(user.id, residence._id, 'owner', session);
      });
      return sessionFor(user.id);
    } catch (err) {
      const key = JSON.stringify((err as { keyValue?: unknown }).keyValue ?? '');
      // invite code clash, try another
      if (isDuplicateKey(err) && key.includes('inviteCode')) continue;
      // someone just created the same one
      if (isDuplicateKey(err) && key.includes('nameKey')) {
        throw duplicateError(await findDuplicates(input.name, { lng: input.lng, lat: input.lat }));
      }
      throw err;
    }
  }
  throw new HttpError(500, 'Could not create the residence, please try again');
}

// invite links skip the location check
export async function joinWithInvite(code: string, user: AuthUser) {
  assertCanJoin(user);
  const residence = await Residence.findOne({ inviteCode: code.toUpperCase() }).lean();
  if (!residence) throw new HttpError(404, 'This invite link is not valid. It may have been replaced by a new one.');

  await withTransaction(async (session) => {
    await assertNoActiveMembership(user.id, session);
    await activate(user.id, residence._id, 'resident', session);
  });
  return sessionFor(user.id);
}

// inside the radius = join now, otherwise it's a request. the position isn't saved
export async function requestToJoin(residenceId: string, point: Coords | undefined, user: AuthUser) {
  assertCanJoin(user);
  const residence = await Residence.findById(residenceId).lean();
  if (!residence) throw notFound('Residence');
  await assertNoActiveMembership(user.id);

  const previous = await Resident.findOne({ user: user.id, residence: residenceId }).lean();
  const [lng, lat] = residence.location.coordinates;
  const inside = point ? distanceMeters(point, { lng, lat }) <= residence.radiusMeters : false;
  // removed people need approval again
  const autoJoin = inside && previous?.status !== 'removed';

  await withTransaction(async (session) => {
    await assertNoActiveMembership(user.id, session);
    if (autoJoin) {
      await activate(user.id, residence._id, 'resident', session);
    } else {
      // one pending request at a time
      await Resident.deleteMany({ user: user.id, status: 'pending', residence: trusted({ $ne: residence._id }) }, { session });
      await Resident.updateOne(
        { user: user.id, residence: residence._id },
        { $set: { role: 'resident', status: 'pending' } },
        { upsert: true, session },
      );
    }
  });
  return { joined: autoJoin, ...(await sessionFor(user.id)) };
}

export async function cancelRequest(user: AuthUser) {
  const { deletedCount } = await Resident.deleteMany({ user: user.id, status: 'pending' });
  if (deletedCount === 0) throw new HttpError(404, 'You have no join request waiting');
  return sessionFor(user.id);
}

// owner has to transfer first (or close it if they live there alone). their reports stay
export async function leave(user: AuthUser) {
  const m = user.membership;
  if (!m) throw new HttpError(409, 'You are not in a residence');
  if (m.role === 'owner') {
    const others = await Resident.countDocuments({ residence: m.residenceId, status: 'active', _id: trusted({ $ne: m.id }) });
    throw others > 0
      ? new HttpError(409, 'Make another resident the owner before leaving your residence', { code: 'TRANSFER_FIRST' })
      : new HttpError(409, "You're the only resident, so leaving means closing the residence", { code: 'ONLY_RESIDENT' });
  }
  await Resident.updateOne({ _id: m.id, status: 'active' }, { $set: { status: 'left' } });
  return sessionFor(user.id);
}

// the owner can close their residence only when nobody else lives there.
// the deletion itself is the same one the platform account uses
export async function assertCanClose(member: Member) {
  const others = await Resident.countDocuments({ residence: member.residenceId, status: 'active', _id: trusted({ $ne: member.id }) });
  if (others > 0) {
    throw new HttpError(409, `${others} other resident(s) still live here. Make one of them the owner instead.`, { code: 'TRANSFER_FIRST' });
  }
}

// managing the current residence

type Member = NonNullable<AuthUser['membership']>;

export async function getCurrent(member: Member) {
  const r = await Residence.findById(member.residenceId).lean();
  if (!r) throw notFound('Residence');
  const [counts, pending, pendingCategories] = await Promise.all([
    residentCounts([r._id]),
    member.role === 'resident' ? Promise.resolve(0) : Resident.countDocuments({ residence: r._id, status: 'pending' }),
    member.role === 'owner' ? Category.countDocuments({ residence: r._id, status: 'pending' }) : Promise.resolve(0),
  ]);
  return {
    residence: { ...publicResidence(r), ...residenceSummary(r, member.role) },
    role: member.role,
    residentCount: counts.get(r._id.toString()) ?? 0,
    pendingCount: pending,
    pendingCategoryCount: pendingCategories,
  };
}

export async function updateCurrent(member: Member, input: { name?: string; description?: string; radiusMeters?: number }) {
  const r = await Residence.findById(member.residenceId);
  if (!r) throw notFound('Residence');
  if (input.name !== undefined && input.name !== r.name) {
    const dupes = (await findDuplicates(input.name, undefined, r._id.toString())).filter((d) => d.reasons.includes('similar name'));
    if (dupes.length) throw new HttpError(409, `"${dupes[0].name}" already uses a very similar name`);
    r.name = input.name;
    r.nameKey = nameKeyOf(input.name);
    // keep the slug so photo folders and links don't break
  }
  if (input.description !== undefined) r.description = input.description;
  if (input.radiusMeters !== undefined) r.radiusMeters = input.radiusMeters;
  await r.save();
  return getCurrent(member);
}

export async function regenerateInvite(member: Member) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const r = await Residence.findByIdAndUpdate(
        member.residenceId,
        { $set: { inviteCode: generateInviteCode() } },
        { new: true, runValidators: true },
      ).lean();
      if (!r) throw notFound('Residence');
      return { inviteCode: r.inviteCode };
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
    }
  }
  throw new HttpError(500, 'Could not create a new invite link, please try again');
}

export async function listResidents(member: Member) {
  const rows = await Resident.find({ residence: member.residenceId, status: 'active' })
    .populate<{ user: { _id: Types.ObjectId; name: string; email: string } | null }>('user', 'name email')
    .lean();
  const order = { owner: 0, admin: 1, resident: 2 } as const;
  return rows
    .filter((m) => m.user)
    .map((m) => ({
      _id: m._id.toString(),
      role: m.role,
      joinedAt: m.joinedAt,
      user: { _id: m.user!._id.toString(), name: m.user!.name, email: m.user!.email },
    }))
    .sort((a, b) => order[a.role] - order[b.role] || a.user.name.localeCompare(b.user.name));
}

export async function listRequests(member: Member) {
  const rows = await Resident.find({ residence: member.residenceId, status: 'pending' })
    .sort({ updatedAt: 1 })
    .populate<{ user: { _id: Types.ObjectId; name: string; email: string } | null }>('user', 'name email')
    .lean();
  return rows
    .filter((m) => m.user)
    .map((m) => ({
      _id: m._id.toString(),
      requestedAt: m.updatedAt,
      user: { _id: m.user!._id.toString(), name: m.user!.name, email: m.user!.email },
    }));
}

async function findInResidence(member: Member, membershipId: string, status: 'active' | 'pending') {
  const target = await Resident.findOne({ _id: membershipId, residence: member.residenceId, status });
  if (!target) throw notFound(status === 'pending' ? 'Join request' : 'Resident');
  return target;
}

export async function approveRequest(member: Member, membershipId: string) {
  const target = await findInResidence(member, membershipId, 'pending');
  await withTransaction(async (session) => {
    const busy = await Resident.exists({ user: target.user, status: 'active' }).session(session);
    if (busy) throw new HttpError(409, 'This person has already joined another residence');
    await activate(target.user.toString(), member.residenceId, 'resident', session);
  });
}

export async function rejectRequest(member: Member, membershipId: string) {
  const target = await findInResidence(member, membershipId, 'pending');
  await target.deleteOne();
}

export async function setRole(member: Member, membershipId: string, role: 'admin' | 'resident') {
  const target = await findInResidence(member, membershipId, 'active');
  if (target.role === 'owner') throw new HttpError(409, 'Use "Transfer ownership" to change the owner');
  target.role = role;
  await target.save();
}

// owner can remove anyone but themselves, admins only residents
export async function removeResident(member: Member, membershipId: string) {
  const target = await findInResidence(member, membershipId, 'active');
  if (target._id.toString() === member.id) throw new HttpError(409, 'Use "Leave residence" to remove yourself');
  if (target.role === 'owner') throw forbidden('The owner cannot be removed');
  if (target.role === 'admin' && member.role !== 'owner') throw forbidden('Only the owner can remove an admin');
  target.status = 'removed';
  await target.save();
}

// old owner becomes an admin
export async function transferOwnership(member: Member, membershipId: string) {
  const target = await findInResidence(member, membershipId, 'active');
  if (target._id.toString() === member.id) throw new HttpError(409, 'You already own this residence');
  await withTransaction((session) => setOwner(member.residenceId, target._id, session));
}

export async function userIdByEmail(email: string) {
  const u = await User.findOne({ email: email.toLowerCase() }).select('_id').lean();
  return u?._id ?? null;
}
