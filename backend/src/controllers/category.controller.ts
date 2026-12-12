import type { Request, Response } from 'express';
import { z } from 'zod';
import { currentMember } from '../middleware/auth';
import * as categories from '../services/category.service';
import { assertObjectId, objectId, parse } from '../utils/validate';

const createSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters').max(60),
  description: z.string().trim().max(300).optional(),
  icon: z.string().trim().regex(/^[a-z0-9-]+$/, 'Invalid icon').max(40).optional(),
  isActive: z.boolean().optional(),
});
const rejectSchema = z.object({ moveTo: objectId('category') });

const categoryId = (req: Request) => assertObjectId(req.params.id, 'category id');
const residenceOf = (req: Request) => currentMember(req).membership.residenceId;

// what the caller can pick: their residence's list, or the shared list
export async function listCategories(req: Request, res: Response) {
  const user = req.user;
  if (user?.systemRole === 'superuser') {
    res.json({ items: await categories.listShared(req.query.all === 'true') });
    return;
  }
  const items = user?.membership
    ? await categories.listForResidence(user.membership.residenceId)
    : await categories.listShared(false);
  res.json({ items });
}

// shared categories (platform account)

export async function createShared(req: Request, res: Response) {
  res.status(201).json({ category: await categories.createShared(parse(createSchema, req.body)) });
}

export async function updateShared(req: Request, res: Response) {
  res.json({ category: await categories.updateShared(categoryId(req), parse(createSchema.partial(), req.body)) });
}

export async function deleteShared(req: Request, res: Response) {
  await categories.deleteShared(categoryId(req));
  res.status(204).end();
}

// a residence's own categories (owner)

export async function listOwn(req: Request, res: Response) {
  res.json({ items: await categories.listOwn(residenceOf(req)) });
}

export async function createOwn(req: Request, res: Response) {
  const user = currentMember(req);
  const category = await categories.createOwn(user.membership.residenceId, parse(createSchema, req.body), user.id);
  res.status(201).json({ category });
}

export async function updateOwn(req: Request, res: Response) {
  res.json({ category: await categories.updateOwn(residenceOf(req), categoryId(req), parse(createSchema.partial(), req.body)) });
}

export async function deleteOwn(req: Request, res: Response) {
  await categories.deleteOwn(residenceOf(req), categoryId(req));
  res.status(204).end();
}

export async function approve(req: Request, res: Response) {
  res.json({ category: await categories.approve(residenceOf(req), categoryId(req)) });
}

export async function reject(req: Request, res: Response) {
  const { moveTo } = parse(rejectSchema, req.body);
  await categories.reject(residenceOf(req), categoryId(req), moveTo);
  res.status(204).end();
}
