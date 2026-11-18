import { expect, test, type Page } from '@playwright/test'
import { loadE2eEnv } from './support/env.ts'
import { PIN_STATE, openPage } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: PIN_STATE })

const { pin: OLD_PIN } = loadE2eEnv()
const NEW_PIN = '482916'
const WRONG_PIN = OLD_PIN === '739204' ? '739205' : '739204'

async function openPinDialog(page: Page): Promise<void> {
  await openPage(page, '/')
  await page.getByRole('button', { name: /E2E PIN/ }).click()
  await page.getByRole('menuitem', { name: 'Ganti PIN' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

async function fillPins(page: Page, current: string, next: string, confirm: string): Promise<void> {
  await page.fill('#pin-current', current)
  await page.fill('#pin-new', next)
  await page.fill('#pin-confirm', confirm)
  await page.getByRole('button', { name: 'Simpan PIN baru' }).click()
}

test.describe('Ganti PIN sendiri', () => {
  test('PIN baru yang mudah ditebak ditolak', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, OLD_PIN, '111111', '111111')
    await expect(page.getByRole('dialog').getByText('PIN terlalu mudah ditebak')).toBeVisible()
  })

  test('PIN saat ini yang salah ditolak', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, WRONG_PIN, NEW_PIN, NEW_PIN)
    await expect(page.getByRole('dialog').getByText('PIN lama salah')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('PIN berhasil diganti', async ({ page }) => {
    await openPinDialog(page)
    await fillPins(page, OLD_PIN, NEW_PIN, NEW_PIN)
    await expect(page.getByText('PIN berhasil diganti.')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('login di perangkat baru: PIN lama gagal, PIN baru berhasil', async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
    const page = await context.newPage()
    try {
      await page.goto('/')
      await page.fill('#username', 'e2epin')
      await page.fill('#pin', OLD_PIN)
      await page.click('button[type=submit]')
      await expect(page.getByText('Username atau PIN salah')).toBeVisible()

      await page.fill('#pin', NEW_PIN)
      await page.click('button[type=submit]')
      await expect(page.locator('main')).toBeVisible()
    } finally {
      await context.close()
    }
  })
})
