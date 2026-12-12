// sign-up email codes: 6 digits, 15 minutes, 5 tries, one resend a minute
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { Types } from 'mongoose';
import { env } from '../config/env';
import { sendMail } from '../config/mail';
import { EmailCode, User } from '../models';
import { HttpError } from '../utils/HttpError';

export const CODE_MINUTES = 15;
export const MAX_ATTEMPTS = 5;
export const RESEND_SECONDS = 60;

// keyed with the server secret so a leaked table can't be brute-forced offline
const hashOf = (userId: Types.ObjectId | string, code: string) =>
  createHmac('sha256', env.JWT_SECRET).update(`${userId}:${code}`).digest('hex');

const wrongCode = () => new HttpError(400, 'That code is wrong or has expired', { code: 'BAD_CODE' });

export async function sendCode(user: { _id: Types.ObjectId; name: string; email: string }) {
  const previous = await EmailCode.findOne({ user: user._id }).lean();
  if (previous) {
    const wait = Math.ceil(RESEND_SECONDS - (Date.now() - previous.sentAt.getTime()) / 1000);
    if (wait > 0) throw new HttpError(429, `Wait ${wait} seconds before asking for another code`, { retryAfter: wait });
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const now = new Date();
  await EmailCode.updateOne(
    { user: user._id },
    { $set: { codeHash: hashOf(user._id, code), expiresAt: new Date(now.getTime() + CODE_MINUTES * 60_000), attempts: 0, sentAt: now } },
    { upsert: true },
  );

  const first = user.name.split(' ')[0];
  await sendMail({
    to: user.email,
    subject: `${code} is your EcoTrack code`,
    text: `Hi ${first},\n\nYour EcoTrack confirmation code is ${code}.\nIt works for ${CODE_MINUTES} minutes.\n\nIf you didn't sign up, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;color:#16302b;max-width:420px">
  <p>Hi ${escapeHtml(first)},</p>
  <p>Your EcoTrack confirmation code is</p>
  <p style="font-size:30px;letter-spacing:8px;font-weight:bold;margin:16px 0">${code}</p>
  <p>It works for ${CODE_MINUTES} minutes. If you didn't sign up, you can ignore this email.</p>
</div>`,
  });
}

// returns the user once the code matches
export async function confirmEmail(email: string, code: string) {
  const user = await User.findOne({ email }).select('+tokenVersion');
  if (!user) throw wrongCode();
  if (user.emailVerified) throw new HttpError(409, 'This email is already confirmed, you can log in');

  const row = await EmailCode.findOne({ user: user._id });
  if (!row || row.expiresAt.getTime() < Date.now()) throw wrongCode();
  if (row.attempts >= MAX_ATTEMPTS) throw new HttpError(429, 'Too many wrong tries. Ask for a new code.', { code: 'TOO_MANY_TRIES' });

  const expected = Buffer.from(row.codeHash, 'hex');
  const given = Buffer.from(hashOf(user._id, code), 'hex');
  if (!timingSafeEqual(expected, given)) {
    await EmailCode.updateOne({ _id: row._id }, { $inc: { attempts: 1 } });
    throw wrongCode();
  }

  user.emailVerified = true;
  await user.save();
  await EmailCode.deleteOne({ _id: row._id });
  return user;
}

// same answer whether or not the email exists
export async function resendCode(email: string) {
  const user = await User.findOne({ email }).select('name email emailVerified').lean();
  if (user && !user.emailVerified) await sendCode(user);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
