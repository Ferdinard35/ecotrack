import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';

const WINDOW_MS = 15 * 60 * 1000;
const message = (what: string) => ({ message: `Too many ${what}. Please wait a few minutes and try again.` });

export const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('requests'),
});

// tighter on login/register to slow down password guessing
export const authLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // only failed attempts count
  skipSuccessfulRequests: true,
  message: message('sign-in attempts'),
});
