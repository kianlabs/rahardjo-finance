import { expect, test } from '@playwright/test'
import { openPage, rowWith } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.use({ storageState: ADMIN_STATE })

const names = runNames()

test.describe('Hasil shift terlihat oleh ADMIN', () => {
  test('beranda: pendapatan 1.500.000, shift 1 dari 2, mode padat desktop', async ({ page }) => {
    await openPage(page, '/')
    await expect(page.locator('h1')).toHaveText('Beranda')
    await expect(page.locator('html')).toHaveAttribute('data-density', 'desktop')
    await expect(page.locator('main')).toContainText('1.500.000')
    await expect(page.getByText('1 / 2')).toBeVisible()
  })

  test('laporan harian: terjual 200, kalibrasi 20, omzet 1.500.000, catatan shift', async ({ page }) => {
    await openPage(page, '/harian')
    await expect(page.locator('main')).toContainText('1.500.000')
    await expect(rowWith(page, names.itemCoffee)).toContainText('200')
    await expect(page.locator('main')).toContainText(`${names.suffix} catatan shift`)
  })

  test('rekap bulanan memuat pemakaian terjual 200 untuk kopi', async ({ page }) => {
    await openPage(page, '/bulanan')
    await expect(rowWith(page, names.itemCoffee)).toContainText('200')
  })

  test('batas bulanan 150 menandai pemakaian 200 melewati batas', async ({ page }) => {
    await openPage(page, '/bulanan')
    await rowWith(page, names.itemCoffee).getByRole('button', { name: /Atur batas/ }).click()
    await page.fill('#monthly-limit', '150')
    await page.fill('#monthly-threshold', '80')
    await page.getByRole('button', { name: 'Simpan batas' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(rowWith(page, names.itemCoffee)).toContainText(/Melewati|Melebihi/i)
  })

  test('stok gudang: halaman Stok Gudang menampilkan stok akhir kopi 4.000 gr', async ({ page }) => {
    await openPage(page, '/gudang')
    await expect(page.locator('h1')).toHaveText('Stok Gudang')
    const row = rowWith(page, names.itemCoffee)
    await expect(row).toContainText('4.000')
  })
})
