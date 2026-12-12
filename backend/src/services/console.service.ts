// superuser console

import { trusted, type Types } from 'mongoose';
import { deleteResidenceImages } from '../config/cloudinary';
import { withTransaction } from '../config/db';
import { RESIDENCE_LIMITS } from '../constants';
import { Category, Comment, Resident, Report, Residence, StatusHistory, Vote } from '../models';
import { HttpError, notFound } from '../utils/HttpError';
import { escapeRegex, paginate } from '../utils/validate';
import * as residence from './residence.service';
import { setOwner } from './ownership';
import { findDuplicates, residentCounts } from './residence.service';

type Acting = Parameters<typeof residence.listResidents>[0];

// the superuser isn't a member anywhere, so act as the owner of the residence being managed
async function actingOwner(id: string): Promise<Acting> {
  const r = await Residence.findById(id).select('slug').lean();
  if (!r) throw notFound('Residence');
  return { id: 'platform', residenceId: r._id.toString(), residenceSlug: r.slug, role: 'owner' };
}

export async function residents(id: string) {
  const as = await actingOwner(id);
  const [active, requests] = await Promise.all([residence.listResidents(as), residence.listRequests(as)]);
  return { residents: active, requests };
}

export async function approveRequest(id: string, membershipId: string) {
  await residence.approveRequest(await actingOwner(id), membershipId);
}

export async function rejectRequest(id: string, membershipId: string) {
  await residence.rejectRequest(await actingOwner(id), membershipId);
}

export async function removeResident(id: string, membershipId: string) {
  await residence.removeResident(await actingOwner(id), membershipId);
}

// owner / admin / resident. making someone owner turns the old owner into an admin
export async function setResidentRole(id: string, membershipId: string, role: 'owner' | 'admin' | 'resident') {
  const as = await actingOwner(id);
  const target = await Resident.findOne({ _id: membershipId, residence: as.residenceId, status: 'active' });
  if (!target) throw notFound('Resident');
  if (role !== 'owner') {
    if (target.role === 'owner') throw new HttpError(409, 'Pick a new owner first, the old one becomes an admin');
    return residence.setRole(as, membershipId, role);
  }
  if (target.role === 'owner') return;
  await withTransaction((session) => setOwner(as.residenceId, target._id, session));
}

async function reportCounts(ids: Types.ObjectId[]) {
  if (ids.length === 0) return new Map<string, number>();
  const rows = await Report.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { residence: { $in: ids } } },
    { $group: { _id: '$residence', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id.toString(), r.count]));
}

async function owners(ids: Types.ObjectId[]) {
  const rows = await Resident.find({ residence: trusted({ $in: ids }), role: 'owner', status: 'active' })
    .populate<{ user: { _id: Types.ObjectId; name: string; email: string } | null }>('user', 'name email')
    .lean();
  return new Map(
    rows.map((m) => [m.residence.toString(), m.user ? { _id: m.user._id.toString(), name: m.user.name, email: m.user.email } : null]),
  );
}

export async function listResidences(query: { verified?: boolean; q?: string; page: number; limit: number }) {
  const filter: Record<string, unknown> = {};
  if (query.verified !== undefined) filter.verified = query.verified;
  if (query.q) filter.name = trusted({ $regex: escapeRegex(query.q), $options: 'i' });

  const [rows, total] = await Promise.all([
    Residence.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Residence.countDocuments(filter),
  ]);
  const ids = rows.map((r) => r._id);
  const [residents, reports, ownerMap] = await Promise.all([residentCounts(ids), reportCounts(ids), owners(ids)]);

  return {
    items: rows.map((r) => ({
      _id: r._id.toString(),
      name: r.name,
      slug: r.slug,
      verified: r.verified,
      createdAt: r.createdAt,
      owner: ownerMap.get(r._id.toString()) ?? null,
      residentCount: residents.get(r._id.toString()) ?? 0,
      reportCount: reports.get(r._id.toString()) ?? 0,
    })),
    ...paginate(query.page, query.limit, total),
  };
}

export async function getResidence(id: string) {
  const r = await Residence.findById(id).lean();
  if (!r) throw notFound('Residence');
  const [residents, reports, ownerMap, admins, pending, duplicates] = await Promise.all([
    residentCounts([r._id]),
    reportCounts([r._id]),
    owners([r._id]),
    Resident.find({ residence: r._id, role: 'admin', status: 'active' })
      .populate<{ user: { name: string } | null }>('user', 'name')
      .lean(),
    Resident.countDocuments({ residence: r._id, status: 'pending' }),
    findDuplicates(r.name, { lng: r.location.coordinates[0], lat: r.location.coordinates[1] }, r._id.toString()),
  ]);
  const [lng, lat] = r.location.coordinates;
  return {
    residence: {
      _id: r._id.toString(),
      name: r.name,
      slug: r.slug,
      description: r.description,
      verified: r.verified,
      radiusMeters: r.radiusMeters,
      location: { lng, lat },
      inviteCode: r.inviteCode,
      createdAt: r.createdAt,
    },
    owner: ownerMap.get(r._id.toString()) ?? null,
    admins: admins.filter((a) => a.user).map((a) => a.user!.name),
    residentCount: residents.get(r._id.toString()) ?? 0,
    reportCount: reports.get(r._id.toString()) ?? 0,
    pendingCount: pending,
    duplicates,
  };
}

// residences less than 200 m apart
export async function duplicatePairs() {
  const all = await Residence.find().select('name location verified').lean();
  const seen = new Set<string>();
  const pairs: { a: { _id: string; name: string; verified: boolean }; b: { _id: string; name: string; verified: boolean }; distanceMeters: number }[] = [];

  for (const r of all) {
    const near = await Residence.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [r.location.coordinates[0], r.location.coordinates[1]] as [number, number] },
          distanceField: 'distance',
          maxDistance: RESIDENCE_LIMITS.duplicateDistance,
          spherical: true,
          query: { _id: { $ne: r._id } },
        },
      },
      { $project: { name: 1, verified: 1, distance: 1 } },
    ]);
    for (const n of near) {
      const key = [r._id.toString(), n._id.toString()].sort().join(':');
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push({
        a: { _id: r._id.toString(), name: r.name, verified: r.verified },
        b: { _id: n._id.toString(), name: n.name, verified: n.verified },
        distanceMeters: Math.round(n.distance),
      });
    }
  }
  return pairs.sort((x, y) => x.distanceMeters - y.distanceMeters);
}

export async function setVerified(id: string, verified: boolean) {
  const r = await Residence.findByIdAndUpdate(id, { $set: { verified } }, { new: true }).lean();
  if (!r) throw notFound('Residence');
  return { _id: r._id.toString(), verified: r.verified };
}

// all or nothing, photos last
export async function deleteResidence(id: string, confirmName: string) {
  const r = await Residence.findById(id).lean();
  if (!r) throw notFound('Residence');
  if (confirmName.trim().toLowerCase() !== r.name.trim().toLowerCase()) {
    throw new HttpError(400, 'Validation failed', { confirmName: 'Type the residence name exactly to confirm' });
  }
  const photos = await Report.find({ residence: r._id, photo: trusted({ $ne: null }) }).select('photo').lean();

  await withTransaction(async (session) => {
    await Vote.deleteMany({ residence: r._id }, { session });
    await Comment.deleteMany({ residence: r._id }, { session });
    await StatusHistory.deleteMany({ residence: r._id }, { session });
    await Report.deleteMany({ residence: r._id }, { session });
    await Resident.deleteMany({ residence: r._id }, { session });
    await Category.deleteMany({ residence: r._id }, { session });
    await Residence.deleteOne({ _id: r._id }, { session });
  });

  await deleteResidenceImages(
    photos.map((p) => p.photo?.publicId).filter((x): x is string => Boolean(x)),
    r.slug,
  );
}
