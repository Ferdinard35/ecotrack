import { Schema, model, type InferSchemaType } from 'mongoose';
import { LIMITS } from '../constants';
import { BASE_OPTIONS } from './_options';

const commentSchema = new Schema(
  {
    residence: { type: Schema.Types.ObjectId, ref: 'Residence', required: true, immutable: true },
    report: { type: Schema.Types.ObjectId, ref: 'Report', required: true, immutable: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.commentMax },
  },
  { collection: 'comments', ...BASE_OPTIONS },
);

// comments in order, also used when a report is deleted
commentSchema.index({ report: 1, createdAt: 1 });
commentSchema.index({ residence: 1 });

export type CommentAttrs = InferSchemaType<typeof commentSchema>;

export const Comment = model('Comment', commentSchema);
