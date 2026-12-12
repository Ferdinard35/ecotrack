import { Schema, model, type InferSchemaType } from 'mongoose';
import { LIMITS, REPORT_STATUSES } from '../constants';
import { BASE_OPTIONS } from './_options';

const photoSchema = new Schema(
  {
    url: { type: String, required: true, match: /^https:\/\// },
    publicId: { type: String, required: true },
  },
  { _id: false, strict: 'throw' },
);

const reportSchema = new Schema(
  {
    // every query is scoped by this
    residence: { type: Schema.Types.ObjectId, ref: 'Residence', required: true, immutable: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: LIMITS.titleMax },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: LIMITS.descriptionMax },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    location: { type: String, required: true, trim: true, minlength: 2, maxlength: LIMITS.locationMax },
    photo: { type: photoSchema, default: null },
    // copy of the latest history entry, updated in the same transaction
    status: { type: String, enum: REPORT_STATUSES, default: 'pending', required: true },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    // cached counts so lists can sort without counting votes
    upvoteCount: { type: Number, default: 0, min: 0 },
    commentCount: { type: Number, default: 0, min: 0 },
  },
  { collection: 'reports', ...BASE_OPTIONS },
);

// residence first, every list is per residence
reportSchema.index({ residence: 1, createdAt: -1 }); // newest / oldest
reportSchema.index({ residence: 1, upvoteCount: -1, createdAt: -1 }); // most upvoted
reportSchema.index({ residence: 1, status: 1, createdAt: -1 }); // status filter + review queue
reportSchema.index({ residence: 1, category: 1, status: 1, createdAt: -1 }); // category filter
reportSchema.index({ reporter: 1, createdAt: -1 }); // "my reports"

export type ReportAttrs = InferSchemaType<typeof reportSchema>;

export const Report = model('Report', reportSchema);
