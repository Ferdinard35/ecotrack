import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // one in-memory replica set for the whole run (transactions need a replica set)
    globalSetup: ['test/globalSetup.ts'],
    // test env vars, set before any app code loads
    setupFiles: ['test/setup.ts', 'test/database.setup.ts'],
    // each file gets its own database, but files share one mongod, so keep it simple
    fileParallelism: false,
    testTimeout: 30_000,
    // the on-disk module cache hands later runs a second copy of vitest ("failed to find the runner")
    fsModuleCache: false,
    // child-process workers hit the same error on Windows when several files run, threads don't
    pool: 'threads',
    hookTimeout: 180_000,
  },
});
