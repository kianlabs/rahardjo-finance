import { expect, test } from '@playwright/test'

import { ADMIN_STATE, openPage, selectOption } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

test.describe('Keuangan (ADMIN)', () => {
  test('pengeluaran: read-only, kelola kategori, lalu input 350.000 lewat Rekapan Keuangan', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await expect(page.getByText('Pengeluaran Tidak Langsung (Otomatis)')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Input di Rekapan Keuangan' })).toBeVisible()

    await page.fill('#category-name', 'Biaya Uji E2E')
    await page.locator('form', { has: page.locator('#category-name') }).getByRole('button').click()
    await expect(page.getByRole('listitem').filter({ hasText: 'Biaya Uji E2E' })).toBeVisible()

    await page.getByRole('button', { name: 'Input di Rekapan Keuangan' }).click()
    await expect(page).toHaveURL(/\/rekapan-keuangan$/)
    await page.getByRole('button', { name: 'Tambah Input Harian' }).click()
    await page.fill('#recap-exp-listrik', '350000')
    await page.getByRole('button', { name: 'Simpan rekapan' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    await openPage(page, '/pengeluaran')
    await expect(page.getByRole('row', { name: /Listrik\/Air/ })).toContainText('350.000')
  })

  test('budget: rencana 500.000, realisasi 350.000, sisa 150.000', async ({ page }) => {
    await openPage(page, '/budget')
    await selectOption(page, '#budget-category', /Listrik/)
    await page.fill('#budget-amount', '500000')
    await page.getByRole('button', { name: 'Simpan rencana' }).click()
    const row = page.getByRole('row', { name: /Listrik/ })
    await expect(row).toContainText('500.000')
    await expect(row).toContainText('350.000')
    await expect(row).toContainText('150.000')
  })

  test('pembelian: draf 10 x 120.000, bayar 500.000, sisa 700.000', async ({ page }) => {
    await openPage(page, '/pembelian')
    await page.getByRole('button', { name: 'Pembelian baru' }).click()
    await selectOption(page, '#purchase-vendor', /Kopi Nusantara/)
    await page.locator('#purchase-line-0-item').click()
    await page.getByRole('option', { name: /Biji Espresso/ }).click()
    await page.fill('#purchase-line-0-qty', '10')
    await page.fill('#purchase-line-0-price', '120000')
    await expect(page.getByRole('dialog')).toContainText('1.200.000')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    const row = page.getByRole('row', { name: /Kopi Nusantara/ })
    await expect(row).toContainText('1.200.000')

    await row.getByRole('button', { name: 'Bayar' }).click()
    await page.fill('#payment-amount', '500000')
    await page.getByRole('button', { name: 'Catat pembayaran' }).click()
    await expect(row).toContainText('700.000')
  })

  test('pembelian tidak menambah stok gudang (aturan Notion)', async ({ page }) => {
    await openPage(page, '/gudang')
    await expect(page.locator('h1')).toHaveText('Stok Gudang')
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toContainText('4.000')
  })

  test('batas bulanan 200 menandai pemakaian 230 melewati batas', async ({ page }) => {
    await openPage(page, '/bulanan')
    await page.getByRole('row', { name: /Biji Espresso/ }).getByRole('button', { name: /Atur batas/ }).click()
    await page.fill('#monthly-limit', '200')
    await page.fill('#monthly-threshold', '80')
    await page.getByRole('button', { name: 'Simpan batas' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toContainText(/Melewati|Melebihi/i)
  })

  test('laba rugi: omzet, biaya operasional, skenario 40%, insentif manual, dan ekspor CSV', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await expect(page.locator('main')).toContainText('1.500.000')
    await expect(page.locator('main')).toContainText('350.000')

    await page.getByRole('radio', { name: 'Skenario 40%' }).click()
    await expect(page.locator('main')).toContainText('600.000')
    await expect(page.locator('main')).toContainText('900.000')

    await page.getByRole('button', { name: 'Atur insentif' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('#monthly-incentive-amount').fill('50000')
    await dialog.getByRole('button', { name: 'Simpan' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('row', { name: /Insentif \(manual\)/ })).toContainText('50.000')

    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /^Ekspor/ }).click()
    await page.getByRole('menuitem', { name: 'CSV' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.csv$/)
  })

  test('laporan: ekspor CSV', async ({ page }) => {
    await openPage(page, '/laporan')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /^Ekspor/ }).click()
    await page.getByRole('menuitem', { name: 'CSV' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.csv$/)
  })
})
