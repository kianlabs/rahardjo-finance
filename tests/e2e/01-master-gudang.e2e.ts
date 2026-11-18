import { expect, test } from '@playwright/test'

import { ADMIN_STATE, openPage, selectOption } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

test.describe('Master data dan gudang (ADMIN)', () => {
  test('Beranda admin tampil', async ({ page }) => {
    await openPage(page, '/')
    await expect(page.locator('h1')).toHaveText('Beranda')
    await expect(page.getByText('Pendapatan').first()).toBeVisible()
  })

  test('tambah item Biji Espresso dan Susu Segar', async ({ page }) => {
    await openPage(page, '/master')
    const items = [
      { code: 'ESP01', name: 'Biji Espresso', category: 'Biji Kopi', unit: /gr/, min: '500', cost: '150' },
      { code: 'MLK01', name: 'Susu Segar', category: 'Dairy', unit: /ml/, min: '2000', cost: '20' },
    ]
    for (const item of items) {
      await page.getByRole('button', { name: 'Tambah item' }).click()
      await page.fill('#item-code', item.code)
      await page.fill('#item-name', item.name)
      await selectOption(page, '#item-category', item.category)
      await selectOption(page, '#item-base-unit', item.unit)
      await page.fill('#item-min-stock', item.min)
      await page.fill('#item-cost', item.cost)
      await page.getByRole('dialog').getByRole('button', { name: 'Simpan' }).click()
      await expect(page.getByRole('row', { name: new RegExp(item.name) })).toBeVisible()
    }
  })

  test('tabel item bisa diurutkan menurut nama', async ({ page }) => {
    await openPage(page, '/master')
    const firstRow = page.getByRole('row').nth(1)
    await page.getByRole('button', { name: /^Nama/ }).click()
    await expect(firstRow).toContainText('Biji Espresso')
    await page.getByRole('button', { name: /^Nama/ }).click()
    await expect(firstRow).toContainText('Susu Segar')
  })

  test('form item kosong tidak tersimpan', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Tambah item' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Simpan' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('tambah vendor', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('tab', { name: /Vendor/ }).click()
    await page.getByRole('button', { name: 'Tambah vendor' }).click()
    await page.fill('#vendor-name', 'CV Kopi Nusantara')
    await page.getByRole('dialog').getByRole('button', { name: 'Simpan' }).click()
    await expect(page.getByRole('row', { name: /CV Kopi Nusantara/ })).toBeVisible()
  })

  test('catat dan posting penerimaan barang menambah stok gudang', async ({ page }) => {
    await openPage(page, '/gudang')
    await page.getByRole('tab', { name: /Penerimaan barang/ }).click()
    await page.getByRole('button', { name: 'Catat penerimaan' }).click()
    await selectOption(page, '#receipt-vendor', /Kopi Nusantara/)
    await selectOption(page, '#receipt-item-0', /ESP01/)
    await page.fill('#receipt-qty-0', '5000')
    await page.fill('#receipt-price-0', '150')
    await page.getByRole('button', { name: 'Tambah baris' }).click()
    await selectOption(page, '#receipt-item-1', /MLK01/)
    await page.fill('#receipt-qty-1', '10000')
    await page.fill('#receipt-price-1', '20')
    await page.getByRole('button', { name: 'Simpan draf' }).click()

    await page.getByRole('button', { name: /^Posting$/ }).first().click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await page.getByRole('alertdialog').getByRole('button', { name: /Ya, posting/i }).click()
    await expect(page.getByText(/Diposting/i).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Stok' }).click()
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toContainText('5.000')
  })

  test('transfer 1.000 gr ke bar, dan transfer melebihi stok diblok', async ({ page }) => {
    await openPage(page, '/gudang')
    const row = page.getByRole('row', { name: /Biji Espresso/ })
    await row.getByRole('button', { name: /Ambil/ }).click()
    await page.fill('#transfer-qty', '1000')
    await expect(page.getByText('4.000 gr')).toBeVisible()
    await page.getByRole('button', { name: 'Kirim transfer' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(row).toContainText('1.000')

    await row.getByRole('button', { name: /Ambil/ }).click()
    await page.fill('#transfer-qty', '999999')
    await expect(page.getByText('Jumlah melebihi stok di gudang.')).toBeVisible()
    await page.getByRole('button', { name: 'Kirim transfer' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})
