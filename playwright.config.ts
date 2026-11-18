import { defineConfig } from '@playwright/test'

import { APP_PORT, PROXY_PORT, loadE2eEnv } from './tests/e2e/support/env.ts'

const env = loadE2eEnv()

// The suite runs against LOCAL Supabase only (see tests/e2e/support/env.ts).
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: ['**/*.setup.ts', '**/*.e2e.ts'],
  globalSetup: './tests/e2e/support/global-setup.ts',
  // Specs build on each other's data (item -> receipt -> shift -> reports), so they run in order.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'id-ID',
    // Local Supabase runs in UTC and matches stock transfers to shift reports by the UTC date
    // (occurred_at::date). Running the browser in UTC keeps both dates equal at any hour, so the
    // suite does not depend on the wall clock. Known gap: between 00:00 and 07:00 WIB the real
    // app and the database disagree on "today" (see PR notes).
    timezoneId: 'UTC',
    acceptDownloads: true,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'e2e',
      testMatch: /.*\.e2e\.ts/,
      dependencies: ['setup'],
      use: { viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'node tests/e2e/support/https-proxy.mjs',
      port: PROXY_PORT,
      ignoreHTTPSErrors: true,
      reuseExistingServer: true,
    },
    {
      command: `npx vite --port ${APP_PORT} --strictPort`,
      url: `http://localhost:${APP_PORT}`,
      reuseExistingServer: true,
      env: {
        VITE_SUPABASE_URL: `https://127.0.0.1:${PROXY_PORT}`,
        VITE_SUPABASE_ANON_KEY: env.anonKey,
      },
    },
  ],
})
