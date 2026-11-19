import { expect, test } from '@playwright/test'
import { mainText, openPage } from './support/helpers.ts'
import { shiftOpening } from './support/shift.ts'
import { BARISTA_STATE, runNames } from './support/state.ts'

test.use({ storageState: BARISTA_STATE })

const names = runNames()

test.describe('Barista di ponsel (390x844)', () => {
  test('mode sentuh dan navigasi bawah aktif di semua halaman operasional', async ({ page }) => {
    for (const path of ['/', '/shift', '/gudang', '/master']) {
      await openPage(page, path)
      await expect(page.locator('html')).toHaveAttribute('data-density', 'touch')
      await expect(page.getByRole('navigation', { name: 'Navigasi cepat' })).toBeVisible()
    }
  })

  test('halaman tidak melebar melewati layar', async ({ page }) => {
    for (const path of ['/', '/shift', '/gudang']) {
      await openPage(page, path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${path}: ada scroll horizontal`).toBeLessThanOrEqual(1)
    }
  })

  test('laporan shift tampil sebagai kartu per item dan hanya baca setelah terkirim', async ({ page }) => {
    await openPage(page, '/shift')
    await expect(page.getByRole('heading', { name: names.itemCoffee, level: 4 })).toBeVisible()
    await expect(page.getByText(/Laporan sudah dikirim|Mode hanya baca/i).first()).toBeVisible()
    await expect(shiftOpening(page, names.itemCoffee).first()).toBeVisible()
    await expect(page.getByLabel('Stok awal')).toHaveCount(0)
  })

  test('palet perintah terbuka dari tombol cari dan hanya memuat halaman operasional', async ({ page }) => {
    await openPage(page, '/')
    await page.getByRole('button', { name: 'Cari halaman' }).click()
    await expect(page.getByPlaceholder(/Cari modul/)).toBeVisible()
    await expect(page.getByRole('option', { name: /Gudang/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Laba Rugi/ })).toHaveCount(0)
    await page.keyboard.press('Escape')
  })

  test('tidak ada angka Rupiah di Beranda ponsel', async ({ page }) => {
    await openPage(page, '/')
    expect(await mainText(page)).not.toMatch(/Rp/)
  })
})
