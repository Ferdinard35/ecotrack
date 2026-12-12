import dns from 'node:dns';
import mongoose, { type ClientSession } from 'mongoose';
import { env, isProduction } from './env';

// $ operators in user input are treated as plain values (no query injection)
mongoose.set('sanitizeFilter', true);
// drop filter fields that aren't in the schema
mongoose.set('strictQuery', true);
// in prod the indexes come from npm run db:migrate
mongoose.set('autoIndex', !isProduction);

export async function connectDB(): Promise<void> {
  if (env.DNS_SERVERS) dns.setServers(env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));

  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: env.DB_MAX_POOL_SIZE,
    // wait for most of the replica set before acking a write
    writeConcern: { w: 'majority' },
  });
  console.log(`MongoDB connected (${mongoose.connection.name})`);
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}

// all writes in `work` succeed or none do
export function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.transaction(work);
}

const STATES: readonly string[] = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export function dbState(): string {
  return STATES[mongoose.connection.readyState] ?? 'unknown';
}
