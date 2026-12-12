import { Schema, model, type InferSchemaType } from 'mongoose';
import { BASE_OPTIONS } from './_options';

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    // icon key from the frontend icon set, e.g. "bin"
    icon: { type: String, trim: true, maxlength: 40, match: /^[a-z0-9-]+$/, default: 'leaf' },
    isActive: { type: Boolean, default: true },
  },
  { collection: 'categories', ...BASE_OPTIONS },
);

// case-insensitive, "Pollution" = "pollution"
categorySchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export type CategoryAttrs = InferSchemaType<typeof categorySchema>;

export const Category = model('Category', categorySchema);

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
