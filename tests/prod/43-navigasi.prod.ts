import { expect, test } from '@playwright/test'
import { openPage } from './support/helpers.ts'
import { ADMIN_STATE } from './support/state.ts'

test.use({ storageState: ADMIN_STATE })

const PAGES = [
  { path: '/', title: 'Beranda' },
  { path: '/harian', title: 'Laporan Harian' },
  { path: '/shift', title: 'Laporan Shift' },
  { path: '/gudang', title: 'Stok Gudang' },
  { path: '/master', title: 'Master Data' },
  { path: '/bulanan', title: 'Rekap Bulanan' },
  { path: '/rekapan-keuangan', title: 'Rekapan Keuangan' },
  { path: '/pendapatan', title: 'Pendapatan Bulanan' },
  { path: '/belanja-bulanan', title: 'Belanja Bulanan' },
  { path: '/pembelian', title: 'Pembelian' },
  { path: '/pengeluaran', title: 'Pengeluaran' },
  { path: '/budget', title: 'Budget & Anggaran' },
  { path: '/laba-rugi', title: 'Laba' },
  { path: '/hpp', title: 'HPP & Pemakaian' },
  { path: '/laporan', title: 'Laporan' },
  { path: '/pengguna', title: 'Pengguna & Akses' },
  { path: '/pengaturan', title: 'Pengaturan' },
] as const

test.describe('Navigasi dan palet perintah (ADMIN)', () => {
  for (const { path, title } of PAGES) {
    test(`halaman ${path} terbuka tanpa galat`, async ({ page }) => {
      await openPage(page, path)
      await expect(page.locator('h1')).toContainText(title)
      await expect(page.getByRole('alert').filter({ hasText: /gagal memuat/i })).toHaveCount(0)
    })
  }

  test('palet perintah Ctrl+K membuka halaman Laba Rugi', async ({ page }) => {
    await openPage(page, '/')
    await page.keyboard.press('Control+k')
    await page.getByPlaceholder(/Cari modul/).fill('laba')
    await expect(page.getByRole('option', { name: /Laba Rugi/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Gudang/ })).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/laba-rugi$/)
  })

  test('palet perintah: tidak ada hasil menampilkan pesan kosong', async ({ page }) => {
    await openPage(page, '/')
    await page.getByRole('button', { name: 'Cari halaman' }).click()
    await page.getByPlaceholder(/Cari modul/).fill('zzzzqx')
    await expect(page.getByText('Modul tidak ditemukan.')).toBeVisible()
  })

  test('menu samping memuat tiga grup untuk ADMIN dan membawa ke halaman', async ({ page }) => {
    await openPage(page, '/')
    for (const group of ['Operasional', 'Keuangan', 'Sistem']) {
      await expect(page.getByText(group, { exact: true }).first()).toBeVisible()
    }
    await page.getByRole('link', { name: 'Pengeluaran', exact: true }).click()
    await expect(page).toHaveURL(/\/pengeluaran$/)
  })

  test('halaman yang tidak ada dialihkan ke Beranda', async ({ page }) => {
    await page.goto('/tidak-ada')
    await expect(page.locator('h1')).toHaveText('Beranda')
  })
})
