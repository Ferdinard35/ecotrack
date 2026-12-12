import { Category, Report, slugify } from '../models';
import { HttpError, notFound } from '../utils/HttpError';

export interface CategoryInput {
  name: string;
  description?: string;
  icon?: string;
  isActive?: boolean;
}

export function listCategories(includeInactive: boolean) {
  return Category.find(includeInactive ? {} : { isActive: true })
    .sort({ name: 1 })
    .collation({ locale: 'en', strength: 2 })
    .lean();
}

export async function createCategory(input: CategoryInput) {
  const category = await Category.create({ ...input, slug: slugify(input.name) });
  return category.toObject();
}

export async function updateCategory(id: string, input: Partial<CategoryInput>) {
  const category = await Category.findById(id);
  if (!category) throw notFound('Category');

  if (input.name !== undefined) {
    category.name = input.name;
    category.slug = slugify(input.name);
  }
  if (input.description !== undefined) category.description = input.description;
  if (input.icon !== undefined) category.icon = input.icon;
  if (input.isActive !== undefined) category.isActive = input.isActive;

  await category.save();
  return category.toObject();
}

// can't delete a category reports still use, hide it instead
export async function deleteCategory(id: string) {
  const inUse = await Report.countDocuments({ category: id });
  if (inUse > 0) {
    throw new HttpError(409, `This category is used by ${inUse} report(s). Hide it instead of deleting it.`);
  }
  const deleted = await Category.findByIdAndDelete(id);
  if (!deleted) throw notFound('Category');
}

export async function assertActiveCategory(id: string) {
  if (!(await Category.exists({ _id: id, isActive: true }))) {
    throw new HttpError(400, 'Validation failed', { category: 'Choose a valid category' });
  }
}
