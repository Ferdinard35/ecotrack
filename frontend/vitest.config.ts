import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // separate from the dev server's cache
  cacheDir: 'node_modules/.vite-test',
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    // typing a whole form is slow in jsdom
    testTimeout: 20_000,
    // env.ts needs one, it's never called
    env: { VITE_API_URL: 'http://api.test/api' },
    // same windows issue as the backend
    fsModuleCache: false,
    pool: 'threads',
  },
})
