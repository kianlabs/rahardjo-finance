import { expect, type Browser, type Locator, type Page } from '@playwright/test'
import { contextOptions } from './context.ts'
import { fillSecret, selectOption } from './helpers.ts'

export type RoleLabel = 'Barista' | 'Finance / Owner'

export function accountRow(page: Page, text: string): Locator {
  return page.getByRole('row').filter({ hasText: text })
}

/** Status is the third column (Nama, Peran, Status, ...). Exact text so "Aktif" never matches "Aktifkan". */
export function statusCell(row: Locator): Locator {
  return row.getByRole('cell').nth(2)
}

export async function fillCreateDialog(
  page: Page,
  input: { fullName: string; username: string; role: RoleLabel; pin: string },
): Promise<void> {
  await page.getByRole('button', { name: 'Tambah akun' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.fill('#account-name', input.fullName)
  await page.fill('#account-username', input.username)
  await selectOption(page, '#account-role', input.role)
  await fillSecret(page, '#account-pin', input.pin)
  await fillSecret(page, '#account-pin-confirm', input.pin)
  await page.getByRole('button', { name: 'Buat akun' }).click()
}

export async function resetPin(page: Page, row: Locator, pin: string): Promise<void> {
  await row.getByRole('button', { name: 'Reset PIN' }).click()
  const dialog = page.getByRole('dialog')
  await fillSecret(page, '#reset-pin', pin)
  await fillSecret(page, '#reset-pin-confirm', pin)
  await dialog.getByRole('button', { name: 'Simpan PIN baru' }).click()
  await expect(dialog).toBeHidden()
}

/** Logs in inside a brand-new context (no stored session) and hands the page to `check`. */
export async function withFreshLogin(
  browser: Browser,
  baseURL: string,
  credentials: { username: string; pin: string },
  check: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext(contextOptions(baseURL))
  const page = await context.newPage()
  try {
    await page.goto('/')
    await page.fill('#username', credentials.username)
    await fillSecret(page, '#pin', credentials.pin)
    await page.click('button[type=submit]')
    await check(page)
  } finally {
    await context.close()
  }
}
