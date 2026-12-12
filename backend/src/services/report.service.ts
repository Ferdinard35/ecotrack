import { trusted, type QueryFilter, type Types } from 'mongoose';
import { deleteImage, uploadImage } from '../config/cloudinary';
import { withTransaction } from '../config/db';
import { LOCKED_STATUSES, type ReportStatus } from '../constants';
import { Comment, Report, StatusHistory, Vote } from '../models';
import type { ReportAttrs } from '../models/Report';
import type { AuthUser } from './auth.service';
import { assertActiveCategory } from './category.service';
import { HttpError, forbidden, notFound } from '../utils/HttpError';
import { escapeRegex, paginate } from '../utils/validate';

// everything here is inside the caller's residence.
// our own operators go through trusted(), see sanitizeFilter in config/db.ts

export type Member = AuthUser & { membership: NonNullable<AuthUser['membership']> };

const isAdminOf = (user: Member) => user.membership.role === 'owner' || user.membership.role === 'admin';

const POPULATE = [
  { path: 'category', select: 'name slug icon' },
  { path: 'reporter', select: 'name' },
];

// most upvoted, then newest
const SORTS = {
  upvotes: { upvoteCount: -1, createdAt: -1 },
  recent: { createdAt: -1 },
  oldest: { createdAt: 1 },
} as const;

export interface ReportQuery {
  q?: string;
  category?: string;
  status?: ReportStatus;
  location?: string;
  reporterId?: string;
  sort: keyof typeof SORTS;
  page: number;
  limit: number;
}

export interface ReportInput {
  title: string;
  description: string;
  category: string;
  location: string;
}

// one query for the whole page
async function votedSet(userId: string, reportIds: Types.ObjectId[]) {
  if (reportIds.length === 0) return new Set<string>();
  const votes = await Vote.find({ user: userId, report: trusted({ $in: reportIds }) }).select('report').lean();
  return new Set(votes.map((v) => v.report.toString()));
}

export async function listReports(query: ReportQuery, user: Member) {
  const filter: QueryFilter<ReportAttrs> = { residence: user.membership.residenceId };
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.reporterId) filter.reporter = query.reporterId;
  if (query.location) filter.location = trusted({ $regex: escapeRegex(query.location), $options: 'i' });
  if (query.q) {
    const rx = trusted({ $regex: escapeRegex(query.q), $options: 'i' });
    filter.$or = [{ title: rx }, { description: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Report.find(filter)
      .sort(SORTS[query.sort])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(POPULATE)
      .lean(),
    Report.countDocuments(filter),
  ]);

  const voted = await votedSet(user.id, items.map((r) => r._id));
  return {
    items: items.map((r) => ({ ...r, hasUpvoted: voted.has(r._id.toString()) })),
    ...paginate(query.page, query.limit, total),
  };
}

// reports from other residences just 404
export async function getReport(id: string, user: Member) {
  const report = await Report.findOne({ _id: id, residence: user.membership.residenceId }).populate(POPULATE).lean();
  if (!report) throw notFound('Report');
  const voted = await votedSet(user.id, [report._id]);
  return { ...report, hasUpvoted: voted.has(report._id.toString()) };
}

// photo goes up first (can't be in the transaction) and gets removed if the DB part fails
export async function createReport(input: ReportInput, photoBuffer: Buffer | undefined, user: Member) {
  await assertActiveCategory(input.category);
  const residence = user.membership.residenceId;
  const photo = photoBuffer ? await uploadImage(photoBuffer, user.membership.residenceSlug) : null;

  try {
    const id = await withTransaction(async (session) => {
      const [report] = await Report.create([{ ...input, residence, photo, reporter: user.id }], { session });
      await StatusHistory.create(
        [{ residence, report: report._id, fromStatus: null, toStatus: report.status, note: 'Report submitted', changedBy: user.id }],
        { session },
      );
      return report._id.toString();
    });
    return getReport(id, user);
  } catch (err) {
    await deleteImage(photo?.publicId);
    throw err;
  }
}

export async function updateReport(
  id: string,
  input: Partial<ReportInput>,
  photo: { buffer?: Buffer; remove: boolean },
  user: Member,
) {
  const report = await Report.findOne({ _id: id, residence: user.membership.residenceId });
  if (!report) throw notFound('Report');
  if (report.reporter.toString() !== user.id) throw forbidden('You can only edit your own reports');
  if (LOCKED_STATUSES.includes(report.status)) {
    throw new HttpError(409, 'Resolved reports are kept as a record and can no longer be edited');
  }
  if (input.category) await assertActiveCategory(input.category);

  const oldPhotoId = report.photo?.publicId;
  let newPhotoId: string | undefined;
  if (photo.buffer) {
    report.photo = await uploadImage(photo.buffer, user.membership.residenceSlug);
    newPhotoId = report.photo.publicId;
  } else if (photo.remove) {
    report.photo = null;
  }

  if (input.title !== undefined) report.title = input.title;
  if (input.description !== undefined) report.description = input.description;
  if (input.location !== undefined) report.location = input.location;
  if (input.category !== undefined) report.set('category', input.category);

  try {
    await report.save();
  } catch (err) {
    await deleteImage(newPhotoId);
    throw err;
  }
  // delete the old photo
  if (newPhotoId || photo.remove) await deleteImage(oldPhotoId);
  return getReport(id, user);
}

// report + votes + comments + history in one go, then the photo
export async function deleteReport(id: string, user: Member) {
  const report = await Report.findOne({ _id: id, residence: user.membership.residenceId }).lean();
  if (!report) throw notFound('Report');

  const isOwner = report.reporter.toString() === user.id;
  const isAdmin = isAdminOf(user);
  if (!isOwner && !isAdmin) throw forbidden('You can only delete your own reports');
  if (!isAdmin && LOCKED_STATUSES.includes(report.status)) {
    throw new HttpError(409, 'Resolved reports are kept as a record and can no longer be deleted');
  }

  await withTransaction(async (session) => {
    await Vote.deleteMany({ report: id }, { session });
    await Comment.deleteMany({ report: id }, { session });
    await StatusHistory.deleteMany({ report: id }, { session });
    await Report.deleteOne({ _id: id }, { session });
  });
  await deleteImage(report.photo?.publicId);
}

export async function assertReportInResidence(id: string, user: Member) {
  if (!(await Report.exists({ _id: id, residence: user.membership.residenceId }))) throw notFound('Report');
}
