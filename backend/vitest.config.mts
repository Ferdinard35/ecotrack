import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // in-memory mongo, replica set because of transactions
    globalSetup: ['test/globalSetup.ts'],
    setupFiles: ['test/setup.ts', 'test/database.setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    // both of these stop "failed to find the runner" on windows
    fsModuleCache: false,
    pool: 'threads',
    hookTimeout: 180_000,
  },
});
