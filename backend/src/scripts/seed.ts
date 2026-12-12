// npm run seed: categories + the superuser account.
// running it again syncs the superuser's password with .env (and logs out old sessions)
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { connectDB, disconnectDB } from '../config/db';
import { LIMITS } from '../constants';
import { Category, EMAIL_PATTERN, User, slugify } from '../models';
import { keepOnlySuperuser, moveSuperuserTo } from '../services/auth.service';
import categories from './data/categories.json';

async function seedCategories() {
  for (const c of categories) {
    const slug = slugify(c.name);
    const result = await Category.updateOne(
      { slug, residence: null },
      { $setOnInsert: { name: c.name, slug, description: c.description, icon: c.icon, isActive: true, status: 'approved', createdBy: null } },
      { upsert: true },
    );
    console.log(`${result.upsertedCount ? 'Created' : 'Exists '}  category: ${c.name}`);
  }
}

async function seedAdmin() {
  const { SEED_ADMIN_NAME: name, SEED_ADMIN_EMAIL: rawEmail, SEED_ADMIN_PASSWORD: password } = env;
  if (!name || !rawEmail || !password) {
    console.log('Skipping admin: set SEED_ADMIN_NAME, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env');
    return;
  }
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new Error('SEED_ADMIN_EMAIL is not a valid email address');
  if (password.length < LIMITS.passwordMin || password.length > LIMITS.passwordMax) {
    throw new Error(`SEED_ADMIN_PASSWORD must be ${LIMITS.passwordMin}-${LIMITS.passwordMax} characters`);
  }

  const moved = await moveSuperuserTo(email);
  const existing = await User.findOne({ email }).select('+password +tokenVersion');
  if (!existing) {
    await User.create({ name, email, password: await bcrypt.hash(password, env.BCRYPT_ROUNDS), systemRole: 'superuser', emailVerified: true });
    console.log('Created  superuser account');
    return;
  }
  await keepOnlySuperuser(existing._id);

  const changes: string[] = moved ? ['email updated from .env'] : [];
  if (existing.name !== name) {
    existing.name = name;
    changes.push('name updated from .env');
  }
  if (existing.systemRole !== 'superuser') {
    existing.systemRole = 'superuser';
    changes.push('made superuser');
  }
  if (!existing.emailVerified) {
    existing.emailVerified = true;
    changes.push('email marked as confirmed');
  }
  if (!(await bcrypt.compare(password, existing.password))) {
    existing.password = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
    existing.tokenVersion = (existing.tokenVersion ?? 0) + 1;
    changes.push('password updated from .env');
  }
  await existing.save();
  console.log(`Exists   superuser account${changes.length ? ` (${changes.join(', ')})` : ''}`);
}

async function main() {
  await connectDB();
  await seedCategories();
  await seedAdmin();
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await disconnectDB();
  process.exit(1);
});
