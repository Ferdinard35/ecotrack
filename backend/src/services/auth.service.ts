import bcrypt from 'bcryptjs';
import { trusted, type Types } from 'mongoose';
import { withTransaction } from '../config/db';
import { env } from '../config/env';
import type { ResidenceRole, SystemRole } from '../constants';
import { Membership, Residence, User, toPublicUser } from '../models';
import { HttpError, notFound } from '../utils/HttpError';
import { signToken, verifyToken } from '../utils/token';
import { handOverOwnership } from './ownership';
import { confirmEmail, sendCode } from './verification.service';

const SUSPENDED = 'This account has been suspended. Contact EcoTrack if you think this is a mistake.';

// built fresh on every request
export interface AuthUser {
  id: string;
  systemRole: SystemRole;
  membership: {
    id: string;
    residenceId: string;
    residenceSlug: string;
    role: ResidenceRole;
  } | null;
}

const hash = (password: string) => bcrypt.hash(password, env.BCRYPT_ROUNDS);

function issueToken(user: { _id: Types.ObjectId; tokenVersion?: number }) {
  return signToken({ sub: user._id.toString(), ver: user.tokenVersion ?? 0 });
}

type ResidenceDoc = {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description?: string | null;
  verified?: boolean | null;
  radiusMeters?: number | null;
  inviteCode: string;
};

// invite code only goes to the owner/admins
export function residenceSummary(r: ResidenceDoc, role?: ResidenceRole | null) {
  return {
    _id: r._id.toString(),
    name: r.name,
    slug: r.slug,
    description: r.description ?? '',
    verified: Boolean(r.verified),
    radiusMeters: r.radiusMeters ?? null,
    ...(role === 'owner' || role === 'admin' ? { inviteCode: r.inviteCode } : {}),
  };
}

// active membership + any pending request
export async function sessionFor(userId: string) {
  const [active, pending] = await Promise.all([
    Membership.findOne({ user: userId, status: 'active' }).populate<{ residence: ResidenceDoc }>('residence').lean(),
    Membership.findOne({ user: userId, status: 'pending' }).populate<{ residence: ResidenceDoc }>('residence').lean(),
  ]);
  return {
    membership:
      active && active.residence
        ? {
            _id: active._id.toString(),
            role: active.role,
            joinedAt: active.joinedAt,
            residence: residenceSummary(active.residence, active.role),
          }
        : null,
    pendingRequest:
      pending && pending.residence
        ? { _id: pending._id.toString(), requestedAt: pending.updatedAt, residence: residenceSummary(pending.residence) }
        : null,
  };
}

async function authResponse(user: Parameters<typeof toPublicUser>[0] & { tokenVersion?: number }) {
  return { token: issueToken(user), user: toPublicUser(user), ...(await sessionFor(user._id.toString())) };
}

export async function register(input: { name: string; email: string; password: string }) {
  if (await User.exists({ email: input.email })) {
    throw new HttpError(409, 'An account with this email already exists');
  }
  // never from the request body
  const user = await User.create({ name: input.name, email: input.email, password: await hash(input.password) });
  try {
    await sendCode(user);
  } catch (err) {
    // no half-made accounts nobody can confirm
    await User.deleteOne({ _id: user._id });
    console.error('Confirmation email failed:', err instanceof Error ? err.message : err);
    throw new HttpError(503, "We couldn't send the confirmation email. Please try again in a moment.");
  }
  return { verificationRequired: true, email: user.email };
}

// right code: the account is confirmed and signed in
export async function verifyEmail(email: string, code: string) {
  const user = await confirmEmail(email, code);
  if (user.suspendedAt) throw new HttpError(403, SUSPENDED, { code: 'ACCOUNT_SUSPENDED' });
  return authResponse(user);
}

export async function login(email: string, password: string) {
  const user = await User.findOne({ email }).select('+password +tokenVersion');
  // same error either way so nobody can check which emails exist
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  if (user.suspendedAt) throw new HttpError(403, SUSPENDED, { code: 'ACCOUNT_SUSPENDED' });
  if (!user.emailVerified) {
    throw new HttpError(403, 'Confirm your email first. Enter the code we sent you.', { code: 'EMAIL_NOT_VERIFIED', email: user.email });
  }
  return authResponse(user);
}

export async function getMe(id: string) {
  const user = await User.findById(id).lean();
  if (!user) throw notFound('User');
  return { user: toPublicUser(user), ...(await sessionFor(id)) };
}

// bumping tokenVersion logs out the other sessions
export async function changePassword(id: string, currentPassword: string, newPassword: string) {
  const user = await User.findById(id).select('+password +tokenVersion');
  if (!user) throw notFound('User');
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw new HttpError(400, 'Validation failed', { currentPassword: 'Your current password is not correct' });
  }
  user.password = await hash(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  return authResponse(user);
}

// roles and membership are read fresh each time, so changes apply straight away
export async function resolveToken(token: string): Promise<AuthUser> {
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const [user, membership] = await Promise.all([
    User.findById(payload.sub).select('systemRole tokenVersion suspendedAt').lean(),
    Membership.findOne({ user: payload.sub, status: 'active' })
      .select('residence role')
      .populate<{ residence: { _id: Types.ObjectId; slug: string } | null }>('residence', 'slug')
      .lean(),
  ]);
  if (!user) throw new HttpError(401, 'Account no longer exists');
  if (user.suspendedAt) throw new HttpError(401, SUSPENDED, { code: 'ACCOUNT_SUSPENDED' });
  if ((user.tokenVersion ?? 0) !== (payload.ver ?? 0)) {
    throw new HttpError(401, 'Your password was changed. Please log in again.');
  }
  return {
    id: user._id.toString(),
    systemRole: user.systemRole,
    membership:
      membership && membership.residence
        ? {
            id: membership._id.toString(),
            residenceId: membership.residence._id.toString(),
            residenceSlug: membership.residence.slug,
            role: membership.role,
          }
        : null,
  };
}

// runs on startup: SEED_ADMIN_EMAIL has to exist and be the superuser. never log the password
// SEED_ADMIN_EMAIL changed: move the current platform account to the new email
// instead of making a second one (only if nobody already uses that email)
export async function moveSuperuserTo(email: string) {
  if (await User.exists({ email })) return false;
  const current = await User.findOne({ systemRole: 'superuser' }).sort({ createdAt: 1 });
  if (!current) return false;
  current.email = email;
  await current.save();
  console.log('Superuser account moved to the new SEED_ADMIN_EMAIL');
  return true;
}

// one platform account at a time
export async function keepOnlySuperuser(id: Types.ObjectId) {
  const res = await User.updateMany({ _id: trusted({ $ne: id }), systemRole: 'superuser' }, { $set: { systemRole: 'user' } });
  if (res.modifiedCount) console.log(`Superuser role removed from ${res.modifiedCount} old account(s)`);
}

export async function ensureSuperuser() {
  const email = env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) {
    console.warn('SEED_ADMIN_EMAIL is not set, so no superuser account is guaranteed.');
    return;
  }
  await moveSuperuserTo(email);
  const existing = await User.findOne({ email }).select('systemRole emailVerified');
  if (existing) {
    // the platform account doesn't belong to any residence. anything it owned is
    // handed on first, so no residence is ever left without an owner
    try {
      await withTransaction(async (session) => {
        const handed = await handOverOwnership(existing._id, session);
        const released = await Membership.deleteMany({ user: existing._id }, { session });
        if (handed) console.log(`Ownership of ${handed} residence(s) handed to the next member`);
        if (released.deletedCount) console.log(`Superuser taken out of ${released.deletedCount} residence membership(s)`);
      });
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      console.warn(`SEED_ADMIN_EMAIL account was not made superuser: ${err.message}. Add another member to that residence first.`);
      return;
    }
    await keepOnlySuperuser(existing._id);
    if (existing.systemRole !== 'superuser') {
      existing.systemRole = 'superuser';
      console.log('Superuser role granted to the configured admin account');
    }
    // the address comes from .env, so it's trusted
    existing.emailVerified = true;
    if (existing.isModified()) await existing.save();
    return;
  }
  if (!env.SEED_ADMIN_PASSWORD || !env.SEED_ADMIN_NAME) {
    console.warn('Superuser account not found and SEED_ADMIN_NAME / SEED_ADMIN_PASSWORD are not set.');
    return;
  }
  await User.create({
    name: env.SEED_ADMIN_NAME,
    email,
    password: await hash(env.SEED_ADMIN_PASSWORD),
    systemRole: 'superuser',
    emailVerified: true,
  });
  console.log('Superuser account created');
}
