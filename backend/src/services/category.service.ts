import { trusted, type ClientSession, type Types } from 'mongoose';
import { withTransaction } from '../config/db';
import { Category, Report, slugify } from '../models';
import { HttpError, notFound } from '../utils/HttpError';

// two kinds of category:
//  - shared (residence: null): every residence gets them, only the platform account edits them
//  - a residence's own: added by its owner, or suggested by a resident while reporting.
//    a suggestion is "pending", and reports filed under it stay hidden until the owner approves it

export interface CategoryInput {
  name: string;
  description?: string;
  icon?: string;
  isActive?: boolean;
}

type Id = Types.ObjectId | string;

const isDuplicateKey = (err: unknown) => (err as { code?: number })?.code === 11000;
const COLLATION = { locale: 'en', strength: 2 } as const;

function nameTaken(name: string) {
  return new HttpError(409, `There is already a category called "${name}"`, { name: 'This category already exists' });
}

// a residence's own category can't reuse the name of a shared one either
async function assertNameFree(name: string, residence: Id | null, excludeId?: Id) {
  const scopes = residence ? [null, residence] : [null];
  const clash = await Category.findOne({
    name,
    residence: trusted({ $in: scopes }),
    ...(excludeId ? { _id: trusted({ $ne: excludeId }) } : {}),
  })
    .collation(COLLATION)
    .lean();
  if (clash) throw nameTaken(clash.name);
}

// shared categories

export function listShared(includeInactive: boolean) {
  return Category.find({ residence: null, ...(includeInactive ? {} : { isActive: true }) })
    .sort({ name: 1 })
    .collation(COLLATION)
    .lean();
}

export async function createShared(input: CategoryInput) {
  await assertNameFree(input.name, null);
  try {
    const category = await Category.create({ ...input, slug: slugify(input.name), residence: null, status: 'approved' });
    return category.toObject();
  } catch (err) {
    if (isDuplicateKey(err)) throw nameTaken(input.name);
    throw err;
  }
}

async function applyChanges(id: Id, residence: Id | null, input: Partial<CategoryInput>) {
  const category = await Category.findOne({ _id: id, residence });
  if (!category) throw notFound('Category');

  if (input.name !== undefined && input.name !== category.name) {
    await assertNameFree(input.name, residence, category._id);
    category.name = input.name;
    category.slug = slugify(input.name);
  }
  if (input.description !== undefined) category.description = input.description;
  if (input.icon !== undefined) category.icon = input.icon;
  if (input.isActive !== undefined) category.isActive = input.isActive;

  try {
    await category.save();
  } catch (err) {
    if (isDuplicateKey(err)) throw nameTaken(category.name);
    throw err;
  }
  return category.toObject();
}

export function updateShared(id: string, input: Partial<CategoryInput>) {
  return applyChanges(id, null, input);
}

// can't delete a category reports still use, hide it instead
async function deleteUnused(id: Id, residence: Id | null) {
  const inUse = await Report.countDocuments({ category: id });
  if (inUse > 0) {
    throw new HttpError(409, `This category is used by ${inUse} report(s). Hide it instead of deleting it.`);
  }
  const deleted = await Category.findOneAndDelete({ _id: id, residence });
  if (!deleted) throw notFound('Category');
}

export function deleteShared(id: string) {
  return deleteUnused(id, null);
}

// what a resident can pick when reporting: the shared ones plus their residence's approved ones
export function listForResidence(residence: Id) {
  return Category.find({ residence: trusted({ $in: [null, residence] }), status: 'approved', isActive: true })
    .sort({ name: 1 })
    .collation(COLLATION)
    .lean();
}

// the owner's view: their residence's own categories, suggestions first, with who suggested them
export async function listOwn(residence: Id) {
  const items = await Category.find({ residence })
    .sort({ status: -1, name: 1 })
    .collation(COLLATION)
    .populate<{ createdBy: { _id: Types.ObjectId; name: string } | null }>('createdBy', 'name')
    .lean();
  const usage = await Report.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { category: { $in: items.map((c) => c._id) } } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const counts = new Map(usage.map((u) => [u._id.toString(), u.count]));
  return items.map((c) => ({ ...c, reportCount: counts.get(c._id.toString()) ?? 0 }));
}

export async function createOwn(residence: Id, input: CategoryInput, userId: Id) {
  await assertNameFree(input.name, residence);
  try {
    const category = await Category.create({
      ...input,
      slug: slugify(input.name),
      residence,
      status: 'approved',
      createdBy: userId,
    });
    return category.toObject();
  } catch (err) {
    if (isDuplicateKey(err)) throw nameTaken(input.name);
    throw err;
  }
}

export function updateOwn(residence: Id, id: string, input: Partial<CategoryInput>) {
  return applyChanges(id, residence, input);
}

export function deleteOwn(residence: Id, id: string) {
  return deleteUnused(id, residence);
}

// a resident's suggestion, made in the same transaction as their report
export async function suggest(
  residence: Id,
  input: { name: string; description?: string; icon?: string },
  userId: Id,
  autoApprove: boolean,
  session: ClientSession,
) {
  await assertNameFree(input.name, residence);
  try {
    const [category] = await Category.create(
      [
        {
          name: input.name,
          description: input.description ?? '',
          ...(input.icon && { icon: input.icon }),
          slug: slugify(input.name),
          residence,
          status: autoApprove ? 'approved' : 'pending',
          createdBy: userId,
        },
      ],
      { session },
    );
    return category;
  } catch (err) {
    if (isDuplicateKey(err)) throw nameTaken(input.name);
    throw err;
  }
}

export async function approve(residence: Id, id: string) {
  const category = await Category.findOneAndUpdate(
    { _id: id, residence, status: 'pending' },
    { $set: { status: 'approved' } },
    { new: true, runValidators: true },
  ).lean();
  if (!category) throw notFound('Suggested category');
  return category;
}

// not a real category: its reports move to one that is, then the suggestion is removed
export async function reject(residence: Id, id: string, moveTo: string) {
  await withTransaction(async (session) => {
    const category = await Category.findOne({ _id: id, residence, status: 'pending' }).session(session);
    if (!category) throw notFound('Suggested category');
    await assertUsable(moveTo, residence, session);
    await Report.updateMany({ residence, category: category._id }, { $set: { category: moveTo } }, { session });
    await category.deleteOne({ session });
  });
}

// a suggestion nobody's report uses any more is just clutter
export async function dropUnusedSuggestion(id: Id) {
  const category = await Category.findOne({ _id: id, status: 'pending' }).select('_id').lean();
  if (category && !(await Report.exists({ category: id }))) await Category.deleteOne({ _id: id, status: 'pending' });
}

// pending suggestions in a residence: reports under these are hidden from everyone but the reporter and owner
export async function pendingIds(residence: Id) {
  const rows = await Category.find({ residence, status: 'pending' }).select('_id').lean();
  return rows.map((c) => c._id);
}

// something a resident is allowed to file a report under
export async function assertUsable(id: string, residence: Id, session?: ClientSession) {
  const query = Category.exists({ _id: id, residence: trusted({ $in: [null, residence] }), status: 'approved', isActive: true });
  if (session) query.session(session);
  if (!(await query)) throw new HttpError(400, 'Validation failed', { category: 'Choose a valid category' });
}
