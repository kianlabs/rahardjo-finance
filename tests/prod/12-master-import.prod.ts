import { expect, test, type Page } from '@playwright/test'
import writeExcelFile from 'write-excel-file/node'
import { openPage } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const names = runNames()
const IMPORT_CATEGORY = `${names.suffix} Impor Kategori`
const IMPORT_VENDOR = `${names.suffix} Impor Vendor`
const IMPORT_ITEM = `${names.suffix} Impor Item`
const IMPORT_CODE = `EPI${names.codeCoffee.slice(3)}`

async function xlsxBuffer(rows: { kategori: string; vendor: string; item: string; code: string }): Promise<Buffer> {
  const sheets = [
    { sheet: 'Kategori', data: [['Nama'], [rows.kategori]] },
    { sheet: 'Vendor', data: [['Nama', 'Kontak', 'Telepon', 'Alamat'], [rows.vendor, `${names.suffix} Kontak`, '081200000001', `${names.suffix} Alamat`]] },
    {
      sheet: 'Item',
      data: [
        ['Kode', 'Nama', 'Kategori', 'Satuan', 'Stok minimum', 'Harga acuan'],
        [rows.code, rows.item, rows.kategori, 'pcs', 50, 1500],
      ],
    },
  ]
  return writeExcelFile(sheets).toBuffer()
}

async function chooseFile(page: Page, buffer: Buffer): Promise<void> {
  await page.getByRole('button', { name: 'Impor dari Excel' }).click()
  await page.setInputFiles('#import-file', {
    name: 'impor-e2eprod.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer,
  })
}

test.describe('Impor master data dari Excel (ADMIN)', () => {
  test('template Excel bisa diunduh', async ({ page }) => {
    await openPage(page, '/master')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Unduh template' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.xlsx$/)
  })

  test('file dengan format tidak didukung ditolak', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Impor dari Excel' }).click()
    await page.setInputFiles('#import-file', { name: 'catatan.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Impor \d+ baris/ })).toHaveCount(0)
  })

  test('file .xlsx tiga sheet: pratinjau OK lalu impor menambah data', async ({ page }) => {
    await openPage(page, '/master')
    await chooseFile(page, await xlsxBuffer({ kategori: IMPORT_CATEGORY, vendor: IMPORT_VENDOR, item: IMPORT_ITEM, code: IMPORT_CODE }))
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('tab', { name: /Kategori.*siap diimpor/ })).toBeVisible()
    await expect(dialog.getByRole('tab', { name: /Vendor.*siap diimpor/ })).toBeVisible()
    await dialog.getByRole('tab', { name: /^Item/ }).click()
    await expect(dialog.getByRole('row', { name: new RegExp(IMPORT_CODE) })).toContainText('OK')
    await dialog.getByRole('button', { name: /^Impor \d+ baris/ }).click()
    await expect(dialog).toContainText('Impor selesai')
    await dialog.getByRole('button', { name: 'Tutup' }).click()
    await expect(page.getByRole('row', { name: new RegExp(IMPORT_ITEM) })).toContainText('1.500')
  })

  test('mengimpor file yang sama lagi ditandai sudah ada dan diblok', async ({ page }) => {
    await openPage(page, '/master')
    await chooseFile(page, await xlsxBuffer({ kategori: IMPORT_CATEGORY, vendor: IMPORT_VENDOR, item: IMPORT_ITEM, code: IMPORT_CODE }))
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText(/sudah ada/i).first()).toBeVisible()
    await expect(dialog.getByRole('button', { name: /^Impor \d+ baris/ })).toBeDisabled()
  })
})
