import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openPage } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.use({ storageState: ADMIN_STATE })

const names = runNames()

test.describe('Pengaturan: audit log dan backup (ADMIN)', () => {
  test('audit log: setiap tipe mutasi dari alur uji muncul lewat filter tipe', async ({ page }) => {
    await openPage(page, '/pengaturan')
    await expect(page.locator('main')).toContainText('Ledger immutable aktif')
    for (const type of ['Penerimaan Barang', 'Transfer Antar Lokasi', 'Konsumsi Terjual', 'Penyesuaian Opname']) {
      await page.getByRole('combobox', { name: 'Filter tipe mutasi' }).click()
      await page.getByRole('option', { name: type, exact: true }).click()
      await expect(page.getByRole('row', { name: new RegExp(type) }).first()).toBeVisible()
    }
  })

  test('audit log: filter menyembunyikan tipe lain dan pencarian menyaring menurut item', async ({ page }) => {
    await openPage(page, '/pengaturan')
    await page.getByRole('combobox', { name: 'Filter tipe mutasi' }).click()
    await page.getByRole('option', { name: 'Penyesuaian Opname' }).click()
    await expect(page.getByRole('row', { name: /Transfer Antar Lokasi/ })).toHaveCount(0)
    await page.getByRole('combobox', { name: 'Filter tipe mutasi' }).click()
    await page.getByRole('option', { name: 'Semua tipe mutasi' }).click()
    await page.getByPlaceholder(/Cari no. mutasi/).fill(names.itemCoffee)
    await expect(page.getByRole('row', { name: new RegExp(names.itemCoffee) }).first()).toBeVisible()
    await page.getByPlaceholder(/Cari no. mutasi/).fill('item-tidak-ada-xyz')
    await expect(page.getByRole('row', { name: new RegExp(names.itemCoffee) })).toHaveCount(0)
  })

  test('backup: unduh JSON berisi semua tabel, tanpa menjalankan restore', async ({ page }, testInfo) => {
    await openPage(page, '/pengaturan')
    await page.getByRole('tab', { name: /Backup/ }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Cadangkan data sekarang/ }).click()
    const file = testInfo.outputPath('backup.json')
    await (await download).saveAs(file)
    await expect(page.getByText('Cadangan data berhasil dibuat dan diunduh')).toBeVisible()
    const json: Record<string, unknown> = JSON.parse(readFileSync(file, 'utf8'))
    const tables = (json.tables ?? json.data ?? json) as Record<string, unknown>
    expect(Object.keys(tables).length).toBeGreaterThan(20)
    expect(Object.keys(tables)).toEqual(expect.arrayContaining(['items', 'goods_receipts', 'application_settings']))
    expect(JSON.stringify(tables.items)).toContain(names.itemCoffee)
  })

  test('restore: file bukan backup ditolak dan tombol pulihkan tidak pernah muncul', async ({ page }) => {
    await openPage(page, '/pengaturan')
    await page.getByRole('tab', { name: /Backup/ }).click()
    await expect(page.getByRole('button', { name: 'Pulihkan data sekarang' })).toHaveCount(0)
    await page.setInputFiles('#restore-file', { name: 'bukan-backup.json', mimeType: 'application/json', buffer: Buffer.from('{"x":1}') })
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pulihkan data sekarang' })).toHaveCount(0)
    await expect(page.getByText(/Riwayat backup/).first()).toBeVisible()
  })
})
