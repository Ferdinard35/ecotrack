import type { Request, Response } from 'express';
import { z } from 'zod';
import { LIMITS } from '../constants';
import { currentUser } from '../middleware/auth';
import * as auth from '../services/auth.service';
import { resendCode as resendCodeFor } from '../services/verification.service';
import { parse } from '../utils/validate';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));
const newPassword = z
  .string()
  .min(LIMITS.passwordMin, `Password must be at least ${LIMITS.passwordMin} characters`)
  .max(LIMITS.passwordMax, `Password must be at most ${LIMITS.passwordMax} characters`);

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(LIMITS.nameMax),
  email,
  password: newPassword,
});
const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required').max(LIMITS.passwordMax) });
const codeSchema = z.object({ email, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') });
const resendSchema = z.object({ email });
const changePasswordSchema = z.object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword });

export async function register(req: Request, res: Response) {
  res.status(201).json(await auth.register(parse(registerSchema, req.body)));
}

export async function verifyEmail(req: Request, res: Response) {
  const { email, code } = parse(codeSchema, req.body);
  res.json(await auth.verifyEmail(email, code));
}

export async function resendCode(req: Request, res: Response) {
  const { email } = parse(resendSchema, req.body);
  await resendCodeFor(email);
  res.json({ ok: true });
}

export async function login(req: Request, res: Response) {
  const { email, password } = parse(loginSchema, req.body);
  res.json(await auth.login(email, password));
}

export async function me(req: Request, res: Response) {
  res.json(await auth.getMe(currentUser(req).id));
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
  res.json(await auth.changePassword(currentUser(req).id, currentPassword, newPassword));
}

// nothing to do server side, the client drops the token
export async function logout(_req: Request, res: Response) {
  res.status(204).end();
}
