import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db';
import { applyValidators, syncIndexes } from '../src/db/schema';

// each test file gets its own empty database with the real validators and indexes
beforeAll(async () => {
  const log = console.log;
  console.log = () => {};
  try {
    await connectDB();
    await applyValidators();
    await syncIndexes();
  } finally {
    console.log = log;
  }
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});
