import { withTransaction } from '../config/db';
import { STATUS_INFO, STATUS_TRANSITIONS, type ReportStatus } from '../constants';
import { Report, StatusHistory } from '../models';
import { assertOpenForActivity, assertReportVisible, type Member } from './report.service';
import { HttpError, notFound } from '../utils/HttpError';

const CHANGED_BY = { path: 'changedBy', select: 'name' };

export async function getHistory(reportId: string, user: Member) {
  await assertReportVisible(reportId, user);
  return StatusHistory.find({ report: reportId }).sort({ createdAt: 1 }).populate(CHANGED_BY).lean();
}

// the route already checked owner/admin. report + history are written together
export async function changeStatus(reportId: string, to: ReportStatus, note: string, admin: Member) {
  const residence = admin.membership.residenceId;
  await assertOpenForActivity(reportId, admin);
  const entryId = await withTransaction(async (session) => {
    const report = await Report.findOne({ _id: reportId, residence }).session(session);
    if (!report) throw notFound('Report');

    const from = report.status;
    if (from === to) throw new HttpError(409, 'The report already has this status');
    if (!STATUS_TRANSITIONS[from].includes(to)) {
      const allowed = STATUS_TRANSITIONS[from].map((s) => STATUS_INFO[s].label).join(', ');
      throw new HttpError(409, `A ${STATUS_INFO[from].label} report can only move to: ${allowed}`);
    }

    report.status = to;
    await report.save({ session });
    const [entry] = await StatusHistory.create(
      [{ residence, report: report._id, fromStatus: from, toStatus: to, note, changedBy: admin.id }],
      { session },
    );
    return entry._id;
  });

  const history = await StatusHistory.findById(entryId).populate(CHANGED_BY).lean();
  return { report: { _id: reportId, status: to }, history };
}

// note only, status stays the same
export async function addNote(reportId: string, note: string, admin: Member) {
  const residence = admin.membership.residenceId;
  const report = await Report.findOne({ _id: reportId, residence }).select('status').lean();
  if (!report) throw notFound('Report');
  const entry = await StatusHistory.create({
    residence,
    report: report._id,
    fromStatus: report.status,
    toStatus: report.status,
    note,
    changedBy: admin.id,
  });
  return StatusHistory.findById(entry._id).populate(CHANGED_BY).lean();
}
