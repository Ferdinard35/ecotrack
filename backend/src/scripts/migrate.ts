// npm run db:migrate: collections, validators, indexes and residence owners. safe to rerun.
import { connectDB, disconnectDB } from '../config/db';
import { applyValidators, disableAutoSchema, syncIndexes } from '../db/schema';
import { trusted } from 'mongoose';
import { User } from '../models';
import { backfillOwners } from '../services/ownership';

disableAutoSchema();

async function main() {
  await connectDB();
  await applyValidators();
  await syncIndexes();

  // accounts made before email codes existed count as confirmed
  const confirmed = await User.updateMany({ emailVerified: trusted({ $exists: false }) }, { $set: { emailVerified: true } });
  console.log(`Users      ${confirmed.modifiedCount} older account(s) marked as confirmed`);

  const owners = await backfillOwners();
  console.log(`Owners     ${owners.filled} copied from memberships, ${owners.promoted} next member(s) promoted`);
  if (owners.ownerless.length) {
    console.warn(`No owner and no members: ${owners.ownerless.join(', ')}. Delete it from the residence list or add a member.`);
    process.exitCode = 1;
  }
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
