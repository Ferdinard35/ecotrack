// npm run db:migrate: collections, validators, indexes and residence owners. safe to rerun.
import { connectDB, disconnectDB } from '../config/db';
import { applyValidators, disableAutoSchema, renameCollections, syncIndexes } from '../db/schema';
import { trusted } from 'mongoose';
import { Category, User } from '../models';
import { backfillOwners } from '../services/ownership';

disableAutoSchema();

async function main() {
  await connectDB();
  await renameCollections();
  await applyValidators();
  await syncIndexes();

  // accounts made before email codes existed count as confirmed
  const confirmed = await User.updateMany({ emailVerified: trusted({ $exists: false }) }, { $set: { emailVerified: true } });
  console.log(`Users      ${confirmed.modifiedCount} older account(s) marked as confirmed`);

  // categories made before residences could have their own are shared and approved
  const shared = await Category.updateMany(
    { status: trusted({ $exists: false }) },
    { $set: { status: 'approved', residence: null, createdBy: null } },
  );
  console.log(`Categories ${shared.modifiedCount} older categor(y/ies) marked as shared`);

  const owners = await backfillOwners();
  console.log(`Owners     ${owners.filled} copied from residents, ${owners.promoted} next resident(s) promoted`);
  if (owners.ownerless.length) {
    console.warn(`No owner and no residents: ${owners.ownerless.join(', ')}. Delete it from the residence list or add a resident.`);
    process.exitCode = 1;
  }
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
