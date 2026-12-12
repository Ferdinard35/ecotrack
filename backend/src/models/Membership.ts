import { Schema, model, type InferSchemaType } from 'mongoose';
import { MEMBERSHIP_STATUSES, RESIDENCE_ROLES } from '../constants';
import { BASE_OPTIONS } from './_options';

const membershipSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    residence: { type: Schema.Types.ObjectId, ref: 'Residence', required: true, immutable: true },
    role: { type: String, enum: RESIDENCE_ROLES, default: 'resident', required: true },
    status: { type: String, enum: MEMBERSHIP_STATUSES, default: 'pending', required: true },
    joinedAt: { type: Date, default: null },
  },
  { collection: 'memberships', ...BASE_OPTIONS },
);

// rejoining reuses the same record
membershipSchema.index({ user: 1, residence: 1 }, { unique: true });
// only one active residence per user
membershipSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { status: 'active' }, name: 'one_active_membership_per_user' },
);
// never two owners in one residence
membershipSchema.index(
  { residence: 1 },
  { unique: true, partialFilterExpression: { role: 'owner', status: 'active' }, name: 'one_owner_per_residence' },
);
// member and request lists
membershipSchema.index({ residence: 1, status: 1, role: 1 });

export type MembershipAttrs = InferSchemaType<typeof membershipSchema>;

export const Membership = model('Membership', membershipSchema);
