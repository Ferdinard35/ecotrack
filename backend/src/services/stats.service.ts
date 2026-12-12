import { Types, trusted } from 'mongoose';
import { OPEN_STATUSES, REPORT_STATUSES, type ReportStatus } from '../constants';
import { Category, Resident, Report } from '../models';
import { listForResidence, pendingIds } from './category.service';
import type { Member } from './report.service';

// per status / category for this residence
// reports under a category that's still waiting for approval aren't counted yet
export async function residenceStats(user: Member) {
  const residence = new Types.ObjectId(user.membership.residenceId);
  const hidden = await pendingIds(residence);
  const match = { residence, category: { $nin: hidden } };
  const [statusCounts, categoryCounts, categories] = await Promise.all([
    Report.aggregate<{ _id: ReportStatus; count: number }>([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Report.aggregate<{ _id: unknown; count: number; open: number }>([
      { $match: match },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          open: { $sum: { $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0] } },
        },
      },
    ]),
    listForResidence(residence),
  ]);

  const byStatus = Object.fromEntries(REPORT_STATUSES.map((s) => [s, 0])) as Record<ReportStatus, number>;
  for (const { _id, count } of statusCounts) byStatus[_id] = count;

  const counts = new Map(categoryCounts.map((c) => [String(c._id), c]));
  const byCategory = categories
    .map((c) => {
      const n = counts.get(String(c._id));
      return { _id: c._id, name: c.name, slug: c.slug, icon: c.icon, count: n?.count ?? 0, open: n?.open ?? 0 };
    })
    .sort((a, b) => b.count - a.count);

  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  return { total, byStatus, byCategory };
}

// across all residences, for the console
export async function categoryUsage() {
  const rows = await Report.aggregate<{ _id: unknown; count: number; open: number }>([
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        open: { $sum: { $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0] } },
      },
    },
  ]);
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return { total, byCategory: rows.map((r) => ({ _id: String(r._id), count: r.count, open: r.open })) };
}

export async function residenceAdminStats(user: Member) {
  const residence = user.membership.residenceId;
  const hidden = await pendingIds(residence);
  const [residents, admins, pendingRequests, awaitingReview, pendingCategories] = await Promise.all([
    Resident.countDocuments({ residence, status: 'active' }),
    Resident.countDocuments({ residence, status: 'active', role: trusted({ $in: ['owner', 'admin'] }) }),
    Resident.countDocuments({ residence, status: 'pending' }),
    Report.countDocuments({ residence, status: 'pending', category: trusted({ $nin: hidden }) }),
    Category.countDocuments({ residence, status: 'pending' }),
  ]);
  return { residents, admins, pendingRequests, awaitingReview, pendingCategories };
}
