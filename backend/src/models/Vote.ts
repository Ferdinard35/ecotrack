import { Schema, model, type InferSchemaType } from 'mongoose';
import { BASE_OPTIONS } from './_options';

const voteSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    residence: { type: Schema.Types.ObjectId, ref: 'Residence', required: true, immutable: true },
    report: { type: Schema.Types.ObjectId, ref: 'Report', required: true, immutable: true },
  },
  { collection: 'votes', ...BASE_OPTIONS },
);

// one upvote per user per report
voteSchema.index({ user: 1, report: 1 }, { unique: true });
// for deleting a report's votes
voteSchema.index({ report: 1 });
voteSchema.index({ residence: 1 });

export type VoteAttrs = InferSchemaType<typeof voteSchema>;

export const Vote = model('Vote', voteSchema);
