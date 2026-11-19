import { expect, test, type Page } from '@playwright/test'
import { ADMIN_STATE, runNames } from './support/state.ts'
import { dialogSave, openPage, rowWith } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const names = runNames()

async function openTab(page: Page, tab: RegExp): Promise<void> {
  await openPage(page, '/master')
  await page.getByRole('tab', { name: tab }).click()
}

test.describe('Master data dasar: kategori, satuan, vendor (ADMIN)', () => {
  test('kategori: form kosong ditolak, tambah, lalu ubah nama', async ({ page }) => {
    await openTab(page, /Kategori/)
    await page.getByRole('button', { name: 'Tambah kategori' }).click()
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.fill('#category-name', names.category)
    await page.fill('#category-description', `${names.suffix} keterangan`)
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(rowWith(page, names.category)).toContainText(`${names.suffix} keterangan`)
    await page.getByRole('button', { name: `Ubah ${names.category}` }).click()
    await page.fill('#category-name', names.categoryRenamed)
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(rowWith(page, names.categoryRenamed)).toBeVisible()
  })

  test('kategori dengan nama sama ditolak', async ({ page }) => {
    await openTab(page, /Kategori/)
    await page.getByRole('button', { name: 'Tambah kategori' }).click()
    await page.fill('#category-name', names.categoryRenamed)
    await dialogSave(page).click()
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('satuan: tambah satuan baru, lalu ubah namanya', async ({ page }) => {
    await openTab(page, /Satuan/)
    await expect(page.getByRole('row', { name: /^Gram gr/ })).toBeVisible()
    await page.getByRole('button', { name: 'Tambah satuan' }).click()
    await page.fill('#unit-name', names.unit)
    await page.fill('#unit-symbol', names.unitSymbol)
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(rowWith(page, names.unit)).toContainText(names.unitSymbol)
    await page.getByRole('button', { name: `Ubah ${names.unit}` }).click()
    await page.fill('#unit-name', `${names.unit} Ubah`)
    await dialogSave(page).click()
    await expect(rowWith(page, `${names.unit} Ubah`)).toBeVisible()
  })

  test('vendor: tambah, ubah, nonaktifkan, aktifkan kembali', async ({ page }) => {
    await openTab(page, /Vendor/)
    await page.getByRole('button', { name: 'Tambah vendor' }).click()
    await page.fill('#vendor-name', names.vendor)
    await page.fill('#vendor-contact', `${names.suffix} Kontak`)
    await page.fill('#vendor-phone', '081234567890')
    await page.fill('#vendor-address', `${names.suffix} Jl. Uji 1`)
    await dialogSave(page).click()
    await expect(rowWith(page, names.vendor)).toContainText('081234567890')
    await page.getByRole('button', { name: `Ubah ${names.vendor}` }).click()
    await page.fill('#vendor-name', names.vendorRenamed)
    await dialogSave(page).click()
    const row = rowWith(page, names.vendorRenamed)
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: 'Nonaktifkan' }).click()
    await expect(row).toContainText('Nonaktif')
    await row.getByRole('button', { name: 'Aktifkan', exact: true }).click()
    await expect(row.getByText('Aktif', { exact: true })).toBeVisible()
  })

  test('pencarian tabel vendor menyaring baris', async ({ page }) => {
    await openTab(page, /Vendor/)
    await page.getByPlaceholder(/Cari vendor/).fill('tidak-ada-vendor-ini')
    await expect(rowWith(page, names.vendorRenamed)).toHaveCount(0)
    await page.getByPlaceholder(/Cari vendor/).fill(names.vendorRenamed)
    await expect(rowWith(page, names.vendorRenamed)).toBeVisible()
  })

  test('lokasi penyimpanan tersedia di stock opname (tidak ada layar kelola lokasi)', async ({ page }) => {
    await openPage(page, '/gudang')
    await page.getByRole('tab', { name: /Stock opname/ }).click()
    await page.getByRole('button', { name: 'Catat stok opname' }).click()
    await page.locator('#stocktake-location').click()
    await expect(page.getByRole('option').filter({ hasText: /Gudang/ })).toBeVisible()
    await expect(page.getByRole('option')).toHaveCount(2)
    await page.keyboard.press('Escape')
  })
})
