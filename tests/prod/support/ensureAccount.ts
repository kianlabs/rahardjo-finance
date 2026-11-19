import { expect, type Page } from '@playwright/test'
import { accountRow, fillCreateDialog, resetPin, statusCell, type RoleLabel } from './accountsUi.ts'

export interface AccountSpec {
  username: string
  fullName: string
  role: RoleLabel
  pin: string
}

/**
 * Creates the account through the Pengguna page. When a previous failed run left it behind,
 * the PIN is reset and the account re-activated instead, so the suite starts from known credentials.
 */
export async function ensureAccount(page: Page, account: AccountSpec): Promise<void> {
  await page.goto('/pengguna')
  await expect(page.locator('h1')).toHaveText('Pengguna & Akses')
  await page.waitForLoadState('networkidle')
  const existing = accountRow(page, `@${account.username}`)
  if ((await existing.count()) === 0) {
    await fillCreateDialog(page, account)
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(accountRow(page, `@${account.username}`)).toBeVisible()
    return
  }
  await resetPin(page, existing, account.pin)
  if ((await statusCell(existing).innerText()).trim() === 'Aktif') return
  await existing.getByRole('button', { name: 'Aktifkan', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, aktifkan' }).click()
  await expect(statusCell(existing)).toHaveText('Aktif')
}
