import { expect, test, type Page } from '@playwright/test'
import { withFreshLogin } from './support/accountsUi.ts'
import { loadProdEnv } from './support/env.ts'
import { fillSecret, openPage } from './support/helpers.ts'
import { PIN_STATE, loadRunState, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: PIN_STATE })

// Only the throw-away account e2eprodpin changes PIN here; the real admin PIN is never touched.
const { pinAccountPin, pinAccountNewPin, wrongPin } = loadRunState()
const { baseUrl } = loadProdEnv()
const names = runNames()

async function openPinDialog(page: Page): Promise<void> {
  await openPage(page, '/')
  await page.getByRole('button', { name: new RegExp(names.fullNamePin) }).click()
  await page.getByRole('menuitem', { name: 'Ganti PIN' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

async function fillPins(page: Page, current: string, next: string, confirm: string): Promise<void> {
  await fillSecret(page, '#pin-current', current)
  await fillSecret(page, '#pin-new', next)
  await fillSecret(page, '#pin-confirm', confirm)
  await page.getByRole('button', { name: 'Simpan PIN baru' }).click()
}

test.describe('Ganti PIN sendiri (akun e2eprodpin)', () => {
  test('PIN baru yang mudah ditebak ditolak', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, pinAccountPin, '111111', '111111')
    await expect(page.getByRole('dialog').getByText('PIN terlalu mudah ditebak')).toBeVisible()
  })

  test('konfirmasi berbeda dan PIN baru sama dengan lama ditolak', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, pinAccountPin, pinAccountNewPin, wrongPin)
    await expect(page.getByRole('dialog').getByText('Konfirmasi PIN tidak sama')).toBeVisible()
    await fillPins(page, pinAccountPin, pinAccountPin, pinAccountPin)
    await expect(page.getByRole('dialog').getByText('PIN baru harus berbeda dari PIN saat ini')).toBeVisible()
  })

  test('PIN saat ini yang salah ditolak', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, wrongPin, pinAccountNewPin, pinAccountNewPin)
    await expect(page.getByRole('dialog').getByText('PIN lama salah')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('PIN berhasil diganti', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, pinAccountPin, pinAccountNewPin, pinAccountNewPin)
    await expect(page.getByText('PIN berhasil diganti.')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('login di perangkat baru: PIN lama gagal, PIN baru berhasil', async ({ browser }) => {
    await withFreshLogin(browser, baseUrl, { username: 'e2eprodpin', pin: pinAccountPin }, async (fresh) => {
      await expect(fresh.getByText('Username atau PIN salah')).toBeVisible()
      await fillSecret(fresh, '#pin', pinAccountNewPin)
      await fresh.click('button[type=submit]')
      await expect(fresh.locator('main')).toBeVisible()
    })
  })
})
