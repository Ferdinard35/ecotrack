import type { Request, Response } from 'express';
import { z } from 'zod';
import { LIMITS } from '../constants';
import { currentMember } from '../middleware/auth';
import * as engagement from '../services/engagement.service';
import { assertObjectId, parse } from '../utils/validate';

const bodySchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(LIMITS.commentMax),
});
const commentPageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(LIMITS.commentsPageMax).default(LIMITS.commentsPageDefault),
});

const reportId = (req: Request) => assertObjectId(req.params.id, 'report id');
const commentId = (req: Request) => assertObjectId(req.params.commentId, 'comment id');

export async function upvote(req: Request, res: Response) {
  res.status(201).json(await engagement.upvote(reportId(req), currentMember(req)));
}

export async function removeUpvote(req: Request, res: Response) {
  res.json(await engagement.removeUpvote(reportId(req), currentMember(req)));
}

export async function listComments(req: Request, res: Response) {
  const { page, limit } = parse(commentPageSchema, req.query);
  res.json(await engagement.listComments(reportId(req), page, limit, currentMember(req)));
}

export async function addComment(req: Request, res: Response) {
  const { body } = parse(bodySchema, req.body);
  res.status(201).json({ comment: await engagement.addComment(reportId(req), body, currentMember(req)) });
}

export async function updateComment(req: Request, res: Response) {
  const { body } = parse(bodySchema, req.body);
  res.json({ comment: await engagement.updateComment(commentId(req), body, currentMember(req)) });
}

export async function deleteComment(req: Request, res: Response) {
  await engagement.deleteComment(commentId(req), currentMember(req));
  res.status(204).end();
}
