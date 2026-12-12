// votes and comments. the counts on the report change in the same transaction.

import { trusted, type Types } from 'mongoose';
import { withTransaction } from '../config/db';
import { Comment, Resident, Report, Vote } from '../models';
import { assertOpenForActivity, assertReportVisible, type Member } from './report.service';
import { HttpError, forbidden, notFound } from '../utils/HttpError';
import { paginate } from '../utils/validate';

const isDuplicateKey = (err: unknown) => (err as { code?: number })?.code === 11000;
const AUTHOR = { path: 'author', select: 'name' };
const isAdminOf = (user: Member) => user.membership.role === 'owner' || user.membership.role === 'admin';

export async function upvote(reportId: string, user: Member) {
  const residence = user.membership.residenceId;
  await assertOpenForActivity(reportId, user);
  return withTransaction(async (session) => {
    if (!(await Report.exists({ _id: reportId, residence }).session(session))) throw notFound('Report');
    try {
      await Vote.create([{ residence, user: user.id, report: reportId }], { session });
    } catch (err) {
      // the unique index is what really stops double votes
      if (isDuplicateKey(err)) throw new HttpError(409, 'You have already upvoted this report');
      throw err;
    }
    const report = await Report.findByIdAndUpdate(
      reportId,
      { $inc: { upvoteCount: 1 } },
      { new: true, projection: { upvoteCount: 1 }, session },
    ).lean();
    return { upvoteCount: report?.upvoteCount ?? 0, hasUpvoted: true };
  });
}

export function removeUpvote(reportId: string, user: Member) {
  return withTransaction(async (session) => {
    const { deletedCount } = await Vote.deleteOne(
      { user: user.id, report: reportId, residence: user.membership.residenceId },
      { session },
    );
    if (deletedCount === 0) throw new HttpError(404, 'You have not upvoted this report');
    const report = await Report.findOneAndUpdate(
      { _id: reportId, upvoteCount: trusted({ $gt: 0 }) },
      { $inc: { upvoteCount: -1 } },
      { new: true, projection: { upvoteCount: 1 }, session },
    ).lean();
    return { upvoteCount: report?.upvoteCount ?? 0, hasUpvoted: false };
  });
}

// so the UI can show owner/admin badges
async function withAuthorRoles<T extends { author: unknown }>(comments: T[], residenceId: string) {
  const ids = comments.map((c) => (c.author as { _id: Types.ObjectId } | null)?._id).filter((id): id is Types.ObjectId => Boolean(id));
  // sanitizeFilter would neutralise a plain $in, so it's marked as ours
  const roles = await Resident.find({ residence: residenceId, user: trusted({ $in: ids }) }).select('user role').lean();
  const roleOf = new Map(roles.map((m) => [m.user.toString(), m.role]));
  return comments.map((c) => {
    const author = c.author as { _id: { toString(): string }; name: string } | null;
    return { ...c, author: author ? { ...author, role: roleOf.get(author._id.toString()) ?? 'resident' } : null };
  });
}

export async function listComments(reportId: string, page: number, limit: number, user: Member) {
  await assertReportVisible(reportId, user);
  const [items, total] = await Promise.all([
    Comment.find({ report: reportId })
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(AUTHOR)
      .lean(),
    Comment.countDocuments({ report: reportId }),
  ]);
  return { items: await withAuthorRoles(items, user.membership.residenceId), ...paginate(page, limit, total) };
}

async function commentForClient(id: unknown, residence: string) {
  const comment = await Comment.findById(id).populate(AUTHOR).lean();
  return comment ? (await withAuthorRoles([comment], residence))[0] : null;
}

export async function addComment(reportId: string, body: string, user: Member) {
  await assertOpenForActivity(reportId, user);
  const residence = user.membership.residenceId;
  const id = await withTransaction(async (session) => {
    if (!(await Report.exists({ _id: reportId, residence }).session(session))) throw notFound('Report');
    const [comment] = await Comment.create([{ residence, report: reportId, author: user.id, body }], { session });
    await Report.updateOne({ _id: reportId }, { $inc: { commentCount: 1 } }, { session });
    return comment._id;
  });
  return commentForClient(id, residence);
}

export async function updateComment(commentId: string, body: string, user: Member) {
  const comment = await Comment.findOne({ _id: commentId, residence: user.membership.residenceId });
  if (!comment) throw notFound('Comment');
  if (comment.author.toString() !== user.id) throw forbidden('You can only edit your own comments');
  comment.body = body;
  await comment.save();
  return commentForClient(commentId, user.membership.residenceId);
}

export function deleteComment(commentId: string, user: Member) {
  return withTransaction(async (session) => {
    const comment = await Comment.findOne({ _id: commentId, residence: user.membership.residenceId }).session(session).lean();
    if (!comment) throw notFound('Comment');
    if (comment.author.toString() !== user.id && !isAdminOf(user)) {
      throw forbidden('You can only delete your own comments');
    }
    await Comment.deleteOne({ _id: commentId }, { session });
    await Report.updateOne(
      { _id: comment.report, commentCount: trusted({ $gt: 0 }) },
      { $inc: { commentCount: -1 } },
      { session },
    );
  });
}
