import type { BrowserContextOptions } from '@playwright/test'
import { isLocalUrl } from './env.ts'

/** Options shared by every context the support code opens by hand (setup and fresh logins). */
export function contextOptions(baseURL: string, storageState?: string): BrowserContextOptions {
  return {
    baseURL,
    storageState,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    ignoreHTTPSErrors: isLocalUrl(baseURL),
    acceptDownloads: true,
  }
}
