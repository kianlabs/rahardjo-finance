import { expect, type Page } from '@playwright/test'
import { fillSecret } from './helpers.ts'

export async function login(page: Page, username: string, pin: string): Promise<void> {
  await page.goto('/')
  await page.fill('#username', username)
  await fillSecret(page, '#pin', pin)
  await page.click('button[type=submit]')
  await expect(page.locator('main')).toBeVisible()
}
