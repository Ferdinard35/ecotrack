import { Schema, model, type InferSchemaType, type Types } from 'mongoose';
import { LIMITS, SYSTEM_ROLES, type SystemRole } from '../constants';
import { BASE_OPTIONS } from './_options';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: LIMITS.nameMax },
    // stored lower-case so the unique index ignores case
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: EMAIL_PATTERN },
    // bcrypt hash, not selected by default
    password: { type: String, required: true, select: false },
    // residence roles are on Membership
    systemRole: { type: String, enum: SYSTEM_ROLES, default: 'user', required: true },
    // false until the code sent to the email is entered
    emailVerified: { type: Boolean, default: false, required: true },
    // set by the platform account. a suspended person can't log in and their tokens stop working
    suspendedAt: { type: Date, default: null },
    // bumped on password change, old tokens stop working
    tokenVersion: { type: Number, default: 0, min: 0, select: false },
  },
  { collection: 'users', ...BASE_OPTIONS },
);

export type UserAttrs = InferSchemaType<typeof userSchema>;

export const User = model('User', userSchema);

// what we send to clients
export function toPublicUser(user: { _id: Types.ObjectId; name: string; email: string; systemRole: SystemRole; createdAt: Date }) {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    systemRole: user.systemRole,
    createdAt: user.createdAt,
  };
}
