// accounts page: list, suspend, restore, delete
import { trusted, type Types } from 'mongoose';
import { deleteImage } from '../config/cloudinary';
import { withTransaction } from '../config/db';
import { Comment, EmailCode, Resident, Report, StatusHistory, User, Vote } from '../models';
import { HttpError, notFound } from '../utils/HttpError';
import { escapeRegex, paginate } from '../utils/validate';
import { handOverOwnership } from './ownership';

export type AccountFilter = 'all' | 'active' | 'suspended' | 'unconfirmed';

export async function listAccounts(query: { q?: string; filter: AccountFilter; page: number; limit: number }) {
  // not the platform account itself
  const filter: Record<string, unknown> = { systemRole: 'user' };
  if (query.q) {
    const rx = { $regex: escapeRegex(query.q), $options: 'i' };
    filter.$or = [{ name: trusted(rx) }, { email: trusted(rx) }];
  }
  if (query.filter === 'active') Object.assign(filter, { suspendedAt: null, emailVerified: true });
  if (query.filter === 'suspended') filter.suspendedAt = trusted({ $ne: null });
  if (query.filter === 'unconfirmed') filter.emailVerified = false;

  const [rows, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .select('name email emailVerified suspendedAt createdAt')
      .lean(),
    User.countDocuments(filter),
  ]);
  const ids = rows.map((u) => u._id);
  const [memberships, reports] = await Promise.all([
    Resident.find({ user: trusted({ $in: ids }), status: 'active' })
      .select('user role residence')
      .populate<{ residence: { _id: Types.ObjectId; name: string } | null }>('residence', 'name')
      .lean(),
    Report.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { reporter: { $in: ids } } },
      { $group: { _id: '$reporter', count: { $sum: 1 } } },
    ]),
  ]);
  const membershipOf = new Map(memberships.map((m) => [m.user.toString(), m]));
  const reportsOf = new Map(reports.map((r) => [r._id.toString(), r.count]));

  return {
    items: rows.map((u) => {
      const m = membershipOf.get(u._id.toString());
      return {
        _id: u._id.toString(),
        name: u.name,
        email: u.email,
        emailVerified: Boolean(u.emailVerified),
        suspended: Boolean(u.suspendedAt),
        suspendedAt: u.suspendedAt ?? null,
        createdAt: u.createdAt,
        residence: m?.residence ? { _id: m.residence._id.toString(), name: m.residence.name, role: m.role } : null,
        reportCount: reportsOf.get(u._id.toString()) ?? 0,
      };
    }),
    ...paginate(query.page, query.limit, total),
  };
}

async function findManageable(id: string) {
  const user = await User.findById(id);
  if (!user) throw notFound('Account');
  if (user.systemRole === 'superuser') throw new HttpError(409, "This account can't be changed here");
  return user;
}

export async function setSuspended(id: string, suspended: boolean) {
  const user = await findManageable(id);
  user.suspendedAt = suspended ? new Date() : null;
  await user.save();
  return { _id: user._id.toString(), suspended, suspendedAt: user.suspendedAt };
}

// for when the code never arrives (wrong address, spam folder): the platform account vouches for the email
export async function confirmEmail(id: string) {
  const user = await findManageable(id);
  if (user.emailVerified) throw new HttpError(409, 'This email is already confirmed');
  await withTransaction(async (session) => {
    user.emailVerified = true;
    await user.save({ session });
    await EmailCode.deleteMany({ user: user._id }, { session });
  });
  return { _id: user._id.toString(), emailVerified: true };
}

// deletes the person and their stuff. their residence goes to the next resident first
export async function deleteAccount(id: string, confirmEmail: string) {
  const user = await findManageable(id);
  if (confirmEmail.trim().toLowerCase() !== user.email) {
    throw new HttpError(400, 'Validation failed', { confirmEmail: 'Type the email address exactly to confirm' });
  }

  const ownReports = await Report.find({ reporter: user._id }).select('_id photo').lean();
  const reportIds = ownReports.map((r) => r._id);

  try {
    await withTransaction(async (session) => {
      await handOverOwnership(user._id, session);

      // their reports + votes/comments/history on them
      await Vote.deleteMany({ report: trusted({ $in: reportIds }) }, { session });
      await Comment.deleteMany({ report: trusted({ $in: reportIds }) }, { session });
      await StatusHistory.deleteMany({ report: trusted({ $in: reportIds }) }, { session });
      await Report.deleteMany({ _id: trusted({ $in: reportIds }) }, { session });

      // their votes and comments elsewhere, counts fixed up
      const votes = await Vote.find({ user: user._id }).select('report').session(session).lean();
      for (const v of votes) await Report.updateOne({ _id: v.report }, { $inc: { upvoteCount: -1 } }, { session });
      await Vote.deleteMany({ user: user._id }, { session });

      const comments = await Comment.find({ author: user._id }).select('report').session(session).lean();
      for (const c of comments) await Report.updateOne({ _id: c.report }, { $inc: { commentCount: -1 } }, { session });
      await Comment.deleteMany({ author: user._id }, { session });

      await Resident.deleteMany({ user: user._id }, { session });
      await EmailCode.deleteMany({ user: user._id }, { session });
      await User.deleteOne({ _id: user._id }, { session });
    });
  } catch (err) {
    if (err instanceof HttpError && err.status === 409) {
      throw new HttpError(409, "They're the only resident of their residence. Delete that residence first, then the account.");
    }
    throw err;
  }

  // photos last, a failed delete just leaves an image behind
  for (const r of ownReports) await deleteImage(r.photo?.publicId);
  return { reportsRemoved: ownReports.length };
}
