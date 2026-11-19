import { expect, test } from '@playwright/test'
import { accountRow, fillCreateDialog, resetPin, statusCell, withFreshLogin } from './support/accountsUi.ts'
import { fillSecret, openPage } from './support/helpers.ts'
import { loadProdEnv } from './support/env.ts'
import { MARKER, USERNAME_PREFIX } from './support/markers.ts'
import { ADMIN_STATE, loadRunState, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const { runId, tmpPin, tmpNextPin } = loadRunState()
const names = runNames()
const env = loadProdEnv()
const TMP_USER = `${USERNAME_PREFIX}tmp${runId}`
const TMP_NAME = `${MARKER} Akun Uji ${runId}`
const ADM_USER = `${USERNAME_PREFIX}adm${runId}`
const ADM_NAME = `${MARKER} Admin Uji ${runId}`

test.describe('Pengguna: kelola akun (ADMIN)', () => {
  test('daftar memuat admin asli dan akun uji barista dan PIN', async ({ page }) => {
    await openPage(page, '/pengguna')
    await expect(page.locator('h1')).toHaveText('Pengguna & Akses')
    await expect(accountRow(page, `@${env.adminUser}`)).toContainText('Finance / Owner')
    await expect(accountRow(page, '@e2eprodbarista')).toContainText('Barista')
    await expect(accountRow(page, '@e2eprodpin')).toContainText(names.fullNamePin)
  })

  test('PIN lemah ditolak dan akun tidak dibuat', async ({ page }) => {
    await openPage(page, '/pengguna')
    for (const weak of ['111111', '123456']) {
      await fillCreateDialog(page, { fullName: `${MARKER} Lemah`, username: `${USERNAME_PREFIX}weak${runId}`, role: 'Barista', pin: weak })
      await expect(page.getByRole('dialog').getByText('PIN terlalu mudah ditebak')).toBeVisible()
      await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click()
      await expect(page.getByRole('dialog')).toBeHidden()
    }
    await expect(accountRow(page, `${USERNAME_PREFIX}weak${runId}`)).toHaveCount(0)
  })

  test('membuat akun BARISTA, lalu username yang sama ditolak', async ({ page }) => {
    await openPage(page, '/pengguna')
    await fillCreateDialog(page, { fullName: TMP_NAME, username: TMP_USER, role: 'Barista', pin: tmpPin })
    await expect(page.getByRole('dialog')).toBeHidden()
    const row = accountRow(page, `@${TMP_USER}`)
    await expect(row).toContainText('Barista')
    await expect(statusCell(row)).toHaveText('Aktif')
    await fillCreateDialog(page, { fullName: `${TMP_NAME} 2`, username: TMP_USER, role: 'Barista', pin: tmpPin })
    await expect(page.getByRole('dialog').getByText(/sudah dipakai/i)).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click()
  })

  test('akun baru masuk dengan PIN awal; barista tidak melihat menu keuangan', async ({ page, browser, baseURL }) => {
    await openPage(page, '/pengguna')
    await withFreshLogin(browser, baseURL ?? env.baseUrl, { username: TMP_USER, pin: tmpPin }, async (fresh) => {
      await expect(fresh.locator('main')).toBeVisible()
      await expect(fresh.getByRole('link', { name: 'Pengguna' })).toHaveCount(0)
    })
  })

  test('reset PIN: PIN lama gagal, PIN baru berhasil', async ({ page, browser, baseURL }) => {
    await openPage(page, '/pengguna')
    await resetPin(page, accountRow(page, `@${TMP_USER}`), tmpNextPin)
    await expect(page.getByText(`PIN ${TMP_NAME} diganti.`)).toBeVisible()
    await withFreshLogin(browser, baseURL ?? env.baseUrl, { username: TMP_USER, pin: tmpPin }, async (fresh) => {
      await expect(fresh.getByText('Username atau PIN salah')).toBeVisible()
      await fillSecret(fresh, '#pin', tmpNextPin)
      await fresh.click('button[type=submit]')
      await expect(fresh.locator('main')).toBeVisible()
    })
  })

  test('menonaktifkan akun memblokir login, lalu mengaktifkannya kembali', async ({ page, browser, baseURL }) => {
    await openPage(page, '/pengguna')
    const row = accountRow(page, `@${TMP_USER}`)
    await row.getByRole('button', { name: 'Nonaktifkan', exact: true }).click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toContainText(`Nonaktifkan ${TMP_NAME}?`)
    await confirm.getByRole('button', { name: 'Ya, nonaktifkan' }).click()
    await expect(confirm).toBeHidden()
    await expect(statusCell(row)).toHaveText('Nonaktif')
    await withFreshLogin(browser, baseURL ?? env.baseUrl, { username: TMP_USER, pin: tmpNextPin }, async (fresh) => {
      await expect(fresh.getByRole('alert')).toBeVisible()
      await expect(fresh.locator('main')).toHaveCount(0)
    })
    await row.getByRole('button', { name: 'Aktifkan', exact: true }).click()
    await confirm.getByRole('button', { name: 'Ya, aktifkan' }).click()
    await expect(statusCell(row)).toHaveText('Aktif')
  })

  test('akun ADMIN kedua: melihat halaman keuangan, lalu dinonaktifkan', async ({ page, browser, baseURL }) => {
    await openPage(page, '/pengguna')
    await fillCreateDialog(page, { fullName: ADM_NAME, username: ADM_USER, role: 'Finance / Owner', pin: tmpPin })
    await expect(page.getByRole('dialog')).toBeHidden()
    const row = accountRow(page, `@${ADM_USER}`)
    await expect(row).toContainText('Finance / Owner')
    await withFreshLogin(browser, baseURL ?? env.baseUrl, { username: ADM_USER, pin: tmpPin }, async (fresh) => {
      await expect(fresh.locator('main')).toBeVisible()
      await fresh.goto('/laba-rugi')
      await expect(fresh.locator('h1')).toContainText('Laba')
    })
    await row.getByRole('button', { name: 'Nonaktifkan', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, nonaktifkan' }).click()
    await expect(statusCell(row)).toHaveText('Nonaktif')
  })

  test('ADMIN tidak bisa menonaktifkan akunnya sendiri (penjaga ADMIN terakhir)', async ({ page }) => {
    await openPage(page, '/pengguna')
    const row = accountRow(page, `@${env.adminUser}`)
    await expect(row.getByRole('button', { name: 'Nonaktifkan', exact: true })).toBeDisabled()
  })
})
