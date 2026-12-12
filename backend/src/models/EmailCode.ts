import { Schema, model } from 'mongoose';
import { BASE_OPTIONS } from './_options';

// the 6-digit code sent when someone signs up. only an HMAC of it is kept,
// and Mongo deletes the row itself once it expires
const emailCodeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    codeHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    expiresAt: { type: Date, required: true },
    // wrong guesses, the code dies after a few
    attempts: { type: Number, default: 0, min: 0, required: true },
    // for the resend cooldown
    sentAt: { type: Date, required: true },
  },
  { collection: 'emailcodes', ...BASE_OPTIONS },
);

emailCodeSchema.index({ user: 1 }, { unique: true });
emailCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'expire_codes' });

export const EmailCode = model('EmailCode', emailCodeSchema);
