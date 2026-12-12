import type { Request, Response } from 'express';
import { z } from 'zod';
import { LIMITS, REPORT_STATUSES } from '../constants';
import { currentMember } from '../middleware/auth';
import * as status from '../services/status.service';
import { assertObjectId, parse } from '../utils/validate';

const changeSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  note: z.string().trim().max(LIMITS.noteMax).optional(),
});
const noteSchema = z.object({
  note: z.string().trim().min(1, 'Note cannot be empty').max(LIMITS.noteMax),
});

const reportId = (req: Request) => assertObjectId(req.params.id, 'report id');

export async function getStatusHistory(req: Request, res: Response) {
  res.json({ items: await status.getHistory(reportId(req), currentMember(req)) });
}

export async function updateStatus(req: Request, res: Response) {
  const { status: to, note } = parse(changeSchema, req.body);
  res.json(await status.changeStatus(reportId(req), to, note ?? '', currentMember(req)));
}

export async function addProgressNote(req: Request, res: Response) {
  const { note } = parse(noteSchema, req.body);
  res.status(201).json({ history: await status.addNote(reportId(req), note, currentMember(req)) });
}
