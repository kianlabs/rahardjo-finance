import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { ADMIN_STATE, BARISTA_STATE, openPage, selectOption } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })

const USERNAME = 'e2ebaru'
const FULL_NAME = 'Barista Baru'
const FIRST_PIN = '583920'
const NEXT_PIN = '694037'

/** Logs in as the new account in a fresh context (no stored session) and hands the page to `check`. */
async function withFreshLogin(browser: Browser, pin: string, check: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const page = await context.newPage()
  try {
    await page.goto('/')
    await page.fill('#username', USERNAME)
    await page.fill('#pin', pin)
    await page.click('button[type=submit]')
    await check(page)
  } finally {
    await context.close()
  }
}

async function fillCreateDialog(page: Page, fullName: string, username: string, pin: string): Promise<void> {
  await page.getByRole('button', { name: 'Tambah akun' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.fill('#account-name', fullName)
  await page.fill('#account-username', username)
  await selectOption(page, '#account-role', 'Barista')
  await page.fill('#account-pin', pin)
  await page.fill('#account-pin-confirm', pin)
  await page.getByRole('button', { name: 'Buat akun' }).click()
}

function accountRow(page: Page, name: string | RegExp): Locator {
  return page.getByRole('row', { name })
}

/** Status is the third column (Nama, Peran, Status, ...). Exact text so "Aktif" never matches "Aktifkan". */
function statusCell(row: Locator): Locator {
  return row.getByRole('cell').nth(2)
}

test.describe('Pengguna: akses BARISTA', () => {
  test.use({ storageState: BARISTA_STATE })

  test('BARISTA yang membuka /pengguna melihat Akses dibatasi dan tidak melihat menu Pengguna', async ({ page }) => {
    await page.goto('/pengguna')
    await expect(page.getByRole('heading', { name: 'Akses dibatasi' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Kembali ke Beranda' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Pengguna' })).toHaveCount(0)
  })
})

test.describe('Pengguna: kelola akun (ADMIN)', () => {
  test.use({ storageState: ADMIN_STATE })

  test('daftar memuat akun E2E Admin dan E2E Barista', async ({ page }) => {
    await openPage(page, '/pengguna')
    await expect(page.locator('h1')).toHaveText('Pengguna & Akses')
    await expect(accountRow(page, /E2E Admin/)).toBeVisible()
    await expect(accountRow(page, /E2E Barista/)).toBeVisible()
  })

  test('PIN lemah 111111 ditolak dan akun tidak dibuat', async ({ page }) => {
    await openPage(page, '/pengguna')
    await fillCreateDialog(page, 'Barista Lemah', 'e2elemah', '111111')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('PIN terlalu mudah ditebak')).toBeVisible()
    await dialog.getByRole('button', { name: 'Batal' }).click()
    await expect(dialog).toBeHidden()
    await expect(accountRow(page, /e2elemah/)).toHaveCount(0)
  })

  test('membuat akun BARISTA e2ebaru', async ({ page }) => {
    await openPage(page, '/pengguna')
    await fillCreateDialog(page, FULL_NAME, USERNAME, FIRST_PIN)
    await expect(page.getByRole('dialog')).toBeHidden()
    const row = accountRow(page, new RegExp(FULL_NAME))
    await expect(row).toContainText(`@${USERNAME}`)
    await expect(row).toContainText('Barista')
    await expect(statusCell(row)).toHaveText('Aktif')
  })

  test('username yang sama ditolak dengan pesan sudah dipakai', async ({ page }) => {
    await openPage(page, '/pengguna')
    await fillCreateDialog(page, 'Barista Kembar', USERNAME, FIRST_PIN)
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText(/sudah dipakai/i)).toBeVisible()
    await expect(dialog).toBeVisible()
  })

  test('akun baru bisa masuk dengan PIN awal', async ({ browser }) => {
    await withFreshLogin(browser, FIRST_PIN, async (page) => {
      await expect(page.locator('main')).toBeVisible()
    })
  })

  test('reset PIN: PIN lama gagal, PIN baru berhasil', async ({ page, browser }) => {
    await openPage(page, '/pengguna')
    await accountRow(page, new RegExp(FULL_NAME)).getByRole('button', { name: 'Reset PIN' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText(FULL_NAME)
    await page.fill('#reset-pin', NEXT_PIN)
    await page.fill('#reset-pin-confirm', NEXT_PIN)
    await dialog.getByRole('button', { name: 'Simpan PIN baru' }).click()
    await expect(page.getByText(`PIN ${FULL_NAME} diganti.`)).toBeVisible()
    await expect(dialog).toBeHidden()

    await withFreshLogin(browser, FIRST_PIN, async (fresh) => {
      await expect(fresh.getByText('Username atau PIN salah')).toBeVisible()
      await fresh.fill('#pin', NEXT_PIN)
      await fresh.click('button[type=submit]')
      await expect(fresh.locator('main')).toBeVisible()
    })
  })

  test('menonaktifkan akun memblokir login, lalu mengaktifkannya kembali', async ({ page, browser }) => {
    await openPage(page, '/pengguna')
    const row = accountRow(page, new RegExp(FULL_NAME))
    await row.getByRole('button', { name: 'Nonaktifkan', exact: true }).click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toContainText(`Nonaktifkan ${FULL_NAME}?`)
    await confirm.getByRole('button', { name: 'Ya, nonaktifkan' }).click()
    await expect(confirm).toBeHidden()
    await expect(statusCell(row)).toHaveText('Nonaktif')

    await withFreshLogin(browser, NEXT_PIN, async (fresh) => {
      await expect(fresh.getByRole('alert')).toBeVisible()
      await expect(fresh.locator('#username')).toBeVisible()
      await expect(fresh.locator('main')).toHaveCount(0)
    })

    await row.getByRole('button', { name: 'Aktifkan', exact: true }).click()
    await confirm.getByRole('button', { name: 'Ya, aktifkan' }).click()
    await expect(confirm).toBeHidden()
    await expect(statusCell(row)).toHaveText('Aktif')
  })

  test('ADMIN tidak bisa menonaktifkan akunnya sendiri', async ({ page }) => {
    await openPage(page, '/pengguna')
    const row = accountRow(page, /E2E Admin/)
    await expect(row).toBeVisible()
    await expect(row.getByRole('button', { name: 'Nonaktifkan', exact: true })).toBeDisabled()
  })
})
