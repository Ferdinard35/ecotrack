import type { Request, Response } from 'express';
import { z } from 'zod';
import * as categories from '../services/category.service';
import { assertObjectId, parse } from '../utils/validate';

const createSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional(),
  icon: z.string().trim().regex(/^[a-z0-9-]+$/, 'Invalid icon').max(40).optional(),
  isActive: z.boolean().optional(),
});

export async function listCategories(req: Request, res: Response) {
  // ?all=true only works for the superuser
  const includeInactive = req.user?.systemRole === 'superuser' && req.query.all === 'true';
  res.json({ items: await categories.listCategories(includeInactive) });
}

export async function createCategory(req: Request, res: Response) {
  res.status(201).json({ category: await categories.createCategory(parse(createSchema, req.body)) });
}

export async function updateCategory(req: Request, res: Response) {
  const id = assertObjectId(req.params.id, 'category id');
  res.json({ category: await categories.updateCategory(id, parse(createSchema.partial(), req.body)) });
}

export async function deleteCategory(req: Request, res: Response) {
  await categories.deleteCategory(assertObjectId(req.params.id, 'category id'));
  res.status(204).end();
}
