import { Schema, model, type InferSchemaType } from 'mongoose';
import { CATEGORY_STATUSES } from '../constants';
import { BASE_OPTIONS } from './_options';

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    slug: { type: String, required: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    // icon key from the frontend icon set, e.g. "bin"
    icon: { type: String, trim: true, maxlength: 40, match: /^[a-z0-9-]+$/, default: 'leaf' },
    isActive: { type: Boolean, default: true },
    // null: offered in every residence (looked after by the platform account).
    // set: only this residence uses it (added or approved by its owner)
    residence: { type: Schema.Types.ObjectId, ref: 'Residence', default: null, immutable: true },
    // a resident's suggestion stays pending until the owner approves it
    status: { type: String, enum: CATEGORY_STATUSES, default: 'approved', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
  },
  { collection: 'categories', ...BASE_OPTIONS },
);

// one name per scope, case-insensitive ("Pollution" = "pollution"). the shared ones have residence null
categorySchema.index({ residence: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
categorySchema.index({ residence: 1, slug: 1 }, { unique: true });
// the owner's "waiting for approval" list
categorySchema.index({ residence: 1, status: 1 });

export type CategoryAttrs = InferSchemaType<typeof categorySchema>;

export const Category = model('Category', categorySchema);

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
