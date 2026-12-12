import type { Request, Response } from 'express';
import { z } from 'zod';
import { LIMITS, REPORT_SORTS, REPORT_STATUSES } from '../constants';
import { currentMember } from '../middleware/auth';
import * as reports from '../services/report.service';
import { assertObjectId, objectId, paginationSchema, parse } from '../utils/validate';

const listSchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  category: objectId('category').optional(),
  status: z.enum(REPORT_STATUSES).optional(),
  location: z.string().trim().max(LIMITS.locationMax).optional(),
  mine: z.enum(['true', 'false']).optional(),
  // most upvoted first, newer wins ties
  sort: z.enum(REPORT_SORTS).default('upvotes'),
});

const createSchema = z.object({
  title: z.string().trim().min(5, 'Title is too short').max(LIMITS.titleMax),
  description: z.string().trim().min(10, 'Description is too short').max(LIMITS.descriptionMax),
  category: objectId('category'),
  location: z.string().trim().min(2, 'Location is required').max(LIMITS.locationMax),
});

const updateSchema = createSchema.partial().extend({ removePhoto: z.enum(['true', 'false']).optional() });

export async function listReports(req: Request, res: Response) {
  const user = currentMember(req);
  const { mine, ...query } = parse(listSchema, req.query);
  const result = await reports.listReports({ ...query, reporterId: mine === 'true' ? user.id : undefined }, user);
  res.json(result);
}

export async function getReport(req: Request, res: Response) {
  const report = await reports.getReport(assertObjectId(req.params.id, 'report id'), currentMember(req));
  res.json({ report });
}

export async function createReport(req: Request, res: Response) {
  const report = await reports.createReport(parse(createSchema, req.body), req.file?.buffer, currentMember(req));
  res.status(201).json({ report });
}

export async function updateReport(req: Request, res: Response) {
  const id = assertObjectId(req.params.id, 'report id');
  const { removePhoto, ...input } = parse(updateSchema, req.body);
  const report = await reports.updateReport(
    id,
    input,
    { buffer: req.file?.buffer, remove: removePhoto === 'true' },
    currentMember(req),
  );
  res.json({ report });
}

export async function deleteReport(req: Request, res: Response) {
  await reports.deleteReport(assertObjectId(req.params.id, 'report id'), currentMember(req));
  res.status(204).end();
}
