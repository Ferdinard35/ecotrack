import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';

// every value from .env is overridden here, so the tests never touch Atlas or Cloudinary.
// empty strings count as "not set" in config/env.ts (and dotenv won't replace them).
const base = inject('mongoUri');
const dbName = `ecotrack_test_${randomUUID().slice(0, 8)}`;
const uri = base.includes('?') ? base.replace('/?', `/${dbName}?`) : `${base.replace(/\/$/, '')}/${dbName}`;

Object.assign(process.env, {
  NODE_ENV: 'test',
  MONGODB_URI: uri,
  DNS_SERVERS: '',
  CLIENT_URLS: 'http://localhost:5173',
  JWT_SECRET: 'test-only-secret-that-is-long-enough-1234567890',
  JWT_EXPIRES_IN: '30d',
  BCRYPT_ROUNDS: '8',
  CLOUDINARY_CLOUD_NAME: '',
  CLOUDINARY_API_KEY: '',
  CLOUDINARY_API_SECRET: '',
  RATE_LIMIT_MAX: '100000',
  AUTH_RATE_LIMIT_MAX: '100000',
  SEED_ADMIN_NAME: 'Platform Tester',
  SEED_ADMIN_EMAIL: 'platform@test.dev',
  SEED_ADMIN_PASSWORD: 'platform-pass-123',
});
