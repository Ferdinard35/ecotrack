import type { Request, Response } from 'express';
import { env, uploadsEnabled } from '../config/env';
import { dbState } from '../config/db';
import {
  ACCEPTED_IMAGE_TYPES,
  LIMITS,
  LOCKED_STATUSES,
  OPEN_STATUSES,
  REPORT_SORTS,
  REPORT_STATUSES,
  RESIDENCE_LIMITS,
  RESIDENCE_ROLES,
  SYSTEM_ROLES,
  STATUS_INFO,
  STATUS_TRANSITIONS,
} from '../constants';

export function getMeta(_req: Request, res: Response) {
  res.json({
    statuses: REPORT_STATUSES.map((value) => ({ value, ...STATUS_INFO[value] })),
    lockedStatuses: LOCKED_STATUSES,
    openStatuses: OPEN_STATUSES,
    statusTransitions: STATUS_TRANSITIONS,
    sorts: REPORT_SORTS,
    systemRoles: SYSTEM_ROLES,
    residenceRoles: RESIDENCE_ROLES,
    residence: RESIDENCE_LIMITS,
    limits: LIMITS,
    upload: {
      enabled: uploadsEnabled,
      maxSizeMb: env.MAX_UPLOAD_MB,
      acceptedTypes: ACCEPTED_IMAGE_TYPES,
    },
  });
}

// polled by Render, uptime pingers and the web app while the server wakes up.
// cheap on purpose: no database query, just the connection state
export function health(_req: Request, res: Response) {
  const db = dbState();
  res.set('Cache-Control', 'no-store');
  res.status(db === 'connected' ? 200 : 503).json({ status: db === 'connected' ? 'ok' : 'degraded', db });
}
