import { Schema, model, type InferSchemaType } from 'mongoose';
import { LIMITS, REPORT_STATUSES } from '../constants';
import { HttpError } from '../utils/HttpError';
import { BASE_OPTIONS } from './_options';

const statusHistorySchema = new Schema(
  {
    residence: { type: Schema.Types.ObjectId, ref: 'Residence', required: true, immutable: true },
    report: { type: Schema.Types.ObjectId, ref: 'Report', required: true, immutable: true },
    fromStatus: { type: String, enum: [...REPORT_STATUSES, null], default: null, immutable: true },
    toStatus: { type: String, enum: REPORT_STATUSES, required: true, immutable: true },
    note: { type: String, trim: true, maxlength: LIMITS.noteMax, default: '', immutable: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  },
  { collection: 'statushistories', ...BASE_OPTIONS },
);

statusHistorySchema.index({ report: 1, createdAt: 1 });
statusHistorySchema.index({ residence: 1 });

// audit trail, never edited
for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'] as const) {
  statusHistorySchema.pre(op, function () {
    throw new HttpError(409, 'Status history entries cannot be changed');
  });
}

export type StatusHistoryAttrs = InferSchemaType<typeof statusHistorySchema>;

export const StatusHistory = model('StatusHistory', statusHistorySchema);
