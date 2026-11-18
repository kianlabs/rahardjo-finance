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
    // Shift reports and transfers are matched by the WIB date (migration 20261119000001).
    timezoneId: 'Asia/Jakarta',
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
      // Edge Function admin-accounts (Pengguna page). The gateway answers 401 without a JWT once it is up.
      command: 'npx -y supabase@3.2.0 functions serve',
      url: `${env.apiUrl}/functions/v1/admin-accounts`,
      reuseExistingServer: true,
      timeout: 180_000,
    },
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
