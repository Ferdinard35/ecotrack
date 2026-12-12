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

const fields = {
  title: z.string().trim().min(5, 'Title is too short').max(LIMITS.titleMax),
  description: z.string().trim().min(10, 'Description is too short').max(LIMITS.descriptionMax),
  category: objectId('category'),
  location: z.string().trim().min(2, 'Location is required').max(LIMITS.locationMax),
};

// pick a category, or suggest a new one (newCategoryName / newCategoryDescription in the form)
const createSchema = z
  .object({
    ...fields,
    category: fields.category.optional(),
    newCategoryName: z.string().trim().min(2, 'Use at least 2 characters').max(60).optional(),
    newCategoryDescription: z.string().trim().max(300).optional(),
    newCategoryIcon: z.string().trim().regex(/^[a-z0-9-]+$/, 'Invalid icon').max(40).optional(),
  })
  .refine((v) => Boolean(v.category) !== Boolean(v.newCategoryName), {
    message: 'Choose a category or suggest a new one',
    path: ['category'],
  });

const updateSchema = z.object(fields).partial().extend({ removePhoto: z.enum(['true', 'false']).optional() });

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
  const { newCategoryName, newCategoryDescription, newCategoryIcon, ...input } = parse(createSchema, req.body);
  const newCategory = newCategoryName
    ? { name: newCategoryName, description: newCategoryDescription, icon: newCategoryIcon }
    : undefined;
  const report = await reports.createReport({ ...input, newCategory }, req.file?.buffer, currentMember(req));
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
