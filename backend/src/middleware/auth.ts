import type { NextFunction, Request, Response } from 'express';
import type { ResidenceRole } from '../constants';
import { resolveToken, type AuthUser } from '../services/auth.service';
import { HttpError, forbidden } from '../utils/HttpError';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function readToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim() || null;
  return null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) throw new HttpError(401, 'Please log in to continue');
  req.user = await resolveToken(token);
  next();
}

// sets req.user if there's a valid token, otherwise carries on
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = await resolveToken(token);
    } catch {
      req.user = undefined;
    }
  }
  next();
}

export function requireSuperuser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw new HttpError(401, 'Please log in to continue');
  if (req.user.systemRole !== 'superuser') throw forbidden('Only the system superuser can do that');
  next();
}

export function requireResidence(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw new HttpError(401, 'Please log in to continue');
  if (!req.user.membership) throw new HttpError(403, 'Join or create a residence first', { code: 'NO_RESIDENCE' });
  next();
}

// owners can do anything admins can
const RANK: Record<ResidenceRole, number> = { resident: 0, admin: 1, owner: 2 };

// minimum role in the current residence
export function requireResidenceRole(minimum: Exclude<ResidenceRole, 'resident'>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new HttpError(401, 'Please log in to continue');
    const membership = req.user.membership;
    if (!membership) throw new HttpError(403, 'Join or create a residence first', { code: 'NO_RESIDENCE' });
    if (RANK[membership.role] < RANK[minimum]) {
      throw forbidden(minimum === 'owner' ? 'Only the residence owner can do that' : 'Only residence admins can do that');
    }
    next();
  };
}

// use after requireAuth
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError(401, 'Please log in to continue');
  return req.user;
}

// use after requireResidence
export function currentMember(req: Request): AuthUser & { membership: NonNullable<AuthUser['membership']> } {
  const user = currentUser(req);
  if (!user.membership) throw new HttpError(403, 'Join or create a residence first', { code: 'NO_RESIDENCE' });
  return user as AuthUser & { membership: NonNullable<AuthUser['membership']> };
}

export function isResidenceAdmin(user: AuthUser): boolean {
  return user.membership?.role === 'owner' || user.membership?.role === 'admin';
}
