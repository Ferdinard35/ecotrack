import type { Request, Response } from 'express';
import { currentMember } from '../middleware/auth';
import * as stats from '../services/stats.service';

export async function getStats(req: Request, res: Response) {
  res.json(await stats.residenceStats(currentMember(req)));
}

export async function getResidenceAdminStats(req: Request, res: Response) {
  res.json(await stats.residenceAdminStats(currentMember(req)));
}
