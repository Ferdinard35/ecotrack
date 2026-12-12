import { trusted, type QueryFilter, type Types } from 'mongoose';
import { deleteImage, uploadImage } from '../config/cloudinary';
import { withTransaction } from '../config/db';
import { LOCKED_STATUSES, type ReportStatus } from '../constants';
import { Comment, Report, StatusHistory, Vote } from '../models';
import type { ReportAttrs } from '../models/Report';
import type { AuthUser } from './auth.service';
import * as categories from './category.service';
import { HttpError, forbidden, notFound } from '../utils/HttpError';
import { escapeRegex, paginate } from '../utils/validate';

// everything here is inside the caller's residence.
// our own operators go through trusted(), see sanitizeFilter in config/db.ts

export type Member = AuthUser & { membership: NonNullable<AuthUser['membership']> };

const isAdminOf = (user: Member) => user.membership.role === 'owner' || user.membership.role === 'admin';

const POPULATE = [
  { path: 'category', select: 'name slug icon status' },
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

// a new report either picks a category or suggests one
export type NewReportInput = Omit<ReportInput, 'category'> & {
  category?: string;
  newCategory?: { name: string; description?: string; icon?: string };
};

const idOf = (value: unknown) => String((value as { _id?: unknown } | null)?._id ?? value);

// a report filed under a category the owner hasn't approved yet is only seen by its reporter and the owner
async function assertVisible(report: { reporter: unknown; category: unknown }, user: Member) {
  const pending = await categories.pendingIds(user.membership.residenceId);
  if (!pending.some((id) => id.equals(idOf(report.category)))) return;
  if (idOf(report.reporter) === user.id || user.membership.role === 'owner') return;
  throw notFound('Report');
}

// votes, comments and status changes wait until the category is approved
export async function assertOpenForActivity(id: string, user: Member) {
  const report = await Report.findOne({ _id: id, residence: user.membership.residenceId }).select('reporter category').lean();
  if (!report) throw notFound('Report');
  await assertVisible(report, user);
  const pending = await categories.pendingIds(user.membership.residenceId);
  if (pending.some((p) => p.equals(report.category))) {
    throw new HttpError(409, 'This report is waiting for the owner to approve its new category', { code: 'CATEGORY_PENDING' });
  }
}

// one query for the whole page
async function votedSet(userId: string, reportIds: Types.ObjectId[]) {
  if (reportIds.length === 0) return new Set<string>();
  const votes = await Vote.find({ user: userId, report: trusted({ $in: reportIds }) }).select('report').lean();
  return new Set(votes.map((v) => v.report.toString()));
}

export async function listReports(query: ReportQuery, user: Member) {
  const filter: QueryFilter<ReportAttrs> = { residence: user.membership.residenceId };
  // your own list also shows the ones still waiting on a category
  const hidden = query.reporterId === user.id ? [] : await categories.pendingIds(user.membership.residenceId);
  if (query.category && hidden.some((id) => id.equals(query.category))) filter.category = trusted({ $in: [] });
  else if (query.category) filter.category = query.category;
  else if (hidden.length) filter.category = trusted({ $nin: hidden });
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
  await assertVisible(report, user);
  const voted = await votedSet(user.id, [report._id]);
  return { ...report, hasUpvoted: voted.has(report._id.toString()) };
}

// photo goes up first (can't be in the transaction) and gets removed if the DB part fails
export async function createReport(input: NewReportInput, photoBuffer: Buffer | undefined, user: Member) {
  const residence = user.membership.residenceId;
  const { newCategory, ...fields } = input;
  if (!newCategory && !fields.category) throw new HttpError(400, 'Validation failed', { category: 'Choose a category' });
  if (fields.category) await categories.assertUsable(fields.category, residence);
  const photo = photoBuffer ? await uploadImage(photoBuffer, user.membership.residenceSlug) : null;

  try {
    const id = await withTransaction(async (session) => {
      let category = fields.category;
      if (newCategory) {
        // the owner's own suggestion needs nobody's approval
        const suggested = await categories.suggest(residence, newCategory, user.id, user.membership.role === 'owner', session);
        category = suggested._id.toString();
      }
      const [report] = await Report.create([{ ...fields, category, residence, photo, reporter: user.id }], { session });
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
  if (input.category) await categories.assertUsable(input.category, user.membership.residenceId);
  const oldCategory = report.category;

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
  // moved off a suggestion: drop the suggestion if nothing else uses it
  if (input.category && !oldCategory.equals(input.category)) await categories.dropUnusedSuggestion(oldCategory);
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
  await categories.dropUnusedSuggestion(report.category);
}

// reading a report's comments or history follows the same rule as reading the report
export async function assertReportVisible(id: string, user: Member) {
  const report = await Report.findOne({ _id: id, residence: user.membership.residenceId }).select('reporter category').lean();
  if (!report) throw notFound('Report');
  await assertVisible(report, user);
}

export async function assertReportInResidence(id: string, user: Member) {
  if (!(await Report.exists({ _id: id, residence: user.membership.residenceId }))) throw notFound('Report');
}
