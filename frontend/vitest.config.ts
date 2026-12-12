import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // keep away from node_modules/.vite, the dev server rewrites it while it runs
  cacheDir: 'node_modules/.vite-test',
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    // typing a whole form in jsdom can pass 5 s on a busy machine
    testTimeout: 20_000,
    // config/env.ts refuses to load without an API URL. nothing is ever called on it
    env: { VITE_API_URL: 'http://api.test/api' },
    // same cache problem as the backend ("failed to find the runner")
    fsModuleCache: false,
    pool: 'threads',
  },
})
