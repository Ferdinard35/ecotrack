import { randomBytes } from 'node:crypto';
import { Schema, model, type InferSchemaType } from 'mongoose';
import { RESIDENCE_LIMITS } from '../constants';
import { BASE_OPTIONS } from './_options';

// no 0/O/1/I/L, easier to read out
const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateInviteCode(length: number = RESIDENCE_LIMITS.inviteCodeLength): string {
  return Array.from(randomBytes(length), (b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join('');
}

// "Akuafo  Hall" and "akuafo-hall" both become "akuafohall"
export function nameKeyOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    // [lng, lat]
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (c: number[]) => c.length === 2 && c[0] >= -180 && c[0] <= 180 && c[1] >= -90 && c[1] <= 90,
        message: 'Invalid coordinates',
      },
    },
  },
  { _id: false, strict: 'throw' },
);

const residenceSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: RESIDENCE_LIMITS.nameMin,
      maxlength: RESIDENCE_LIMITS.nameMax,
    },
    // normalised name for duplicate checks
    nameKey: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, match: /^[a-z0-9-]+$/ },
    description: { type: String, trim: true, maxlength: RESIDENCE_LIMITS.descriptionMax, default: '' },
    location: { type: pointSchema, required: true },
    radiusMeters: {
      type: Number,
      min: RESIDENCE_LIMITS.radiusMin,
      max: RESIDENCE_LIMITS.radiusMax,
      default: RESIDENCE_LIMITS.radiusDefault,
    },
    inviteCode: { type: String, required: true, unique: true, match: /^[A-Z0-9]+$/ },
    verified: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    // a residence can't exist without an owner. this always matches the active
    // owner membership, both change together in one transaction
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { collection: 'residences', ...BASE_OPTIONS },
);

residenceSchema.index({ location: '2dsphere' }); // "near me" and duplicate checks
// same name ignoring case/spaces/dashes is refused here,
// near misses are caught in findDuplicates
residenceSchema.index({ nameKey: 1 }, { unique: true, name: 'unique_residence_name' });
residenceSchema.index({ verified: 1, createdAt: -1 }); // console "unverified" filter
residenceSchema.index({ owner: 1 }); // "which residence does this user own"

export type ResidenceAttrs = InferSchemaType<typeof residenceSchema>;

export const Residence = model('Residence', residenceSchema);
