import { Schema, model } from 'mongoose';
import { BASE_OPTIONS } from './_options';

// sign-up code. only the hash is stored, the TTL index cleans up old ones
const emailCodeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    codeHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    expiresAt: { type: Date, required: true },
    // wrong guesses
    attempts: { type: Number, default: 0, min: 0, required: true },
    // for the resend cooldown
    sentAt: { type: Date, required: true },
  },
  { collection: 'emailcodes', ...BASE_OPTIONS },
);

emailCodeSchema.index({ user: 1 }, { unique: true });
emailCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'expire_codes' });

export const EmailCode = model('EmailCode', emailCodeSchema);
