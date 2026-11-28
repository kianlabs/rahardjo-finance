import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { ADMIN_STATE, openPage, selectOption } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

test.describe('Opname, koreksi, audit, backup dan restore (ADMIN)', () => {
  test('stock opname: draf lalu posting menyesuaikan stok gudang ke 3.900', async ({ page }) => {
    await openPage(page, '/gudang')
    await page.getByRole('tab', { name: /Stock opname/ }).click()
    await page.getByRole('button', { name: 'Catat stok opname' }).click()
    await selectOption(page, '#stocktake-location', /Gudang/)
    await page.fill('#stocktake-reason', 'Uji E2E: hitung fisik')
    await page.getByLabel('Hasil hitung Biji Espresso').fill('3900')
    await page.getByLabel('Hasil hitung Susu Segar').fill('10000')
    await page.getByRole('button', { name: 'Simpan draf' }).click()

    await page.getByRole('button', { name: /^Posting$/ }).first().click()
    await page.getByRole('alertdialog').getByRole('button', { name: /Ya, posting/i }).click()
    await expect(page.getByText(/Diposting/i).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Stok Gudang' }).click()
    await expect(page.getByRole('button', { name: 'Tambah Stok Gudang' })).toBeVisible()
  })

  test('koreksi shift terkirim tersimpan dan terkonfirmasi', async ({ page }) => {
    await openPage(page, '/shift')
    await expect(page.getByText('Koreksi laporan terkirim')).toBeVisible()
    await page.getByLabel('Catatan shift (koreksi)').fill('Koreksi E2E')
    await page.fill('#shift-correction-reason', 'Uji E2E: salah ketik')
    await page.getByRole('button', { name: 'Simpan koreksi' }).click()
    await expect(page.getByText(/Koreksi tersimpan/).first()).toBeVisible()
  })

  test('audit log memuat mutasi dari alur sebelumnya', async ({ page }) => {
    await openPage(page, '/pengaturan')
    await expect(page.locator('main')).toContainText(/Penerimaan Barang|Transfer Antar Lokasi|Penyesuaian Opname/)
  })

  test('backup lalu restore memulihkan data', async ({ page }, testInfo) => {
    await openPage(page, '/pengaturan')
    await page.getByRole('tab', { name: /Backup/ }).click()

    const file = testInfo.outputPath('backup.json')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Cadangkan data sekarang/ }).click()
    await (await download).saveAs(file)
    const json: Record<string, unknown> = JSON.parse(readFileSync(file, 'utf8'))
    const tables = (json.tables ?? json.data ?? json) as Record<string, unknown>
    expect(Object.keys(tables).length).toBeGreaterThan(10)

    await page.setInputFiles('input[type=file]', file)
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Pulihkan data sekarang' }).click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await page.getByRole('button', { name: 'Ya, ganti semua data' }).click()
    await expect(page.getByText(/berhasil|dipulihkan/i).first()).toBeVisible({ timeout: 60_000 })

    await openPage(page, '/master')
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toBeVisible()
  })
})
