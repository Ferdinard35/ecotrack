import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { HttpError } from './HttpError';
import { LIMITS } from '../constants';

// 400 with field errors if it doesn't parse
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      fields[key] ??= issue.message;
    }
    throw new HttpError(400, 'Validation failed', fields);
  }
  return result.data;
}

export const objectId = (label = 'id') =>
  z.string().refine((v) => isValidObjectId(v), { message: `Invalid ${label}` });

export function assertObjectId(value: unknown, label = 'id'): string {
  if (typeof value !== 'string' || !isValidObjectId(value)) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return value;
}

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
});

export function paginate(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
