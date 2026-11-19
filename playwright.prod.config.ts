import { defineConfig } from '@playwright/test'
import { isLocalUrl, loadProdEnv } from './tests/prod/support/env.ts'

// Full-feature suite for the PRODUCTION site. Credentials come from PROD_* variables only.
// Traces and videos stay off on purpose: they would record the PINs typed into the forms.
const { baseUrl } = loadProdEnv()
const DESKTOP = { width: 1440, height: 900 }
const TABLET = { width: 820, height: 1180 }

export default defineConfig({
  testDir: './tests/prod',
  testMatch: '**/*.prod.ts',
  globalSetup: './tests/prod/support/global-setup.ts',
  // Projects run in the order listed: data entered by the admin is read by the barista, then by the reports.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  outputDir: './test-results-prod',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-prod' }]],
  use: {
    baseURL: baseUrl,
    trace: 'off',
    video: 'off',
    screenshot: 'only-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    acceptDownloads: true,
    ignoreHTTPSErrors: isLocalUrl(baseUrl),
  },
  projects: [
    { name: 'admin-master', testMatch: /\/1\d-.*\.prod\.ts$/, use: { viewport: DESKTOP } },
    {
      name: 'barista-tablet',
      testMatch: /\/2[0-1]-.*\.prod\.ts$/,
      use: { viewport: TABLET, hasTouch: true, isMobile: true },
    },
    {
      name: 'barista-phone',
      testMatch: /\/22-.*\.prod\.ts$/,
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    { name: 'admin-reports', testMatch: /\/[3-5]\d-.*\.prod\.ts$/, use: { viewport: DESKTOP } },
  ],
})
