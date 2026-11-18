import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { ADMIN_STATE, BARISTA_STATE, openPage } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })

const csv = (text: string) => ({ name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') })

test.describe('Import master data (ADMIN)', () => {
  test.use({ storageState: ADMIN_STATE })

  test('template Excel bisa diunduh', async ({ page }) => {
    await openPage(page, '/master')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Unduh template' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.xlsx$/)
  })

  test('kode item yang sudah ada ditandai error dan memblokir impor', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Impor dari Excel' }).click()
    await page.setInputFiles(
      '#import-file',
      csv('Kode,Nama,Kategori,Satuan\nESP01,Duplikat Espresso,Biji Kopi,gr\nSRP01,Sirup Vanila,Dairy,ml\n'),
    )
    await page.getByRole('combobox', { name: /berisi data apa/i }).click()
    await page.getByRole('option', { name: 'Item' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('row', { name: /ESP01/ })).toContainText(/sudah ada/i)
    await expect(dialog.getByRole('row', { name: /SRP01/ })).toContainText('OK')
    await expect(dialog.getByRole('button', { name: /^Impor \d+ baris/ })).toBeDisabled()
  })

  test('file bersih diimpor dan item baru muncul di tabel', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Impor dari Excel' }).click()
    await page.setInputFiles(
      '#import-file',
      csv('Kode,Nama,Kategori,Satuan,Stok minimum\nSRP01,Sirup Vanila,Dairy,ml,300\nCUP01,Gelas 12 oz,Dairy,pcs,100\n'),
    )
    await page.getByRole('combobox', { name: /berisi data apa/i }).click()
    await page.getByRole('option', { name: 'Item' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: 'Impor 2 baris' })).toBeEnabled()
    await dialog.getByRole('button', { name: 'Impor 2 baris' }).click()
    await expect(dialog).toContainText('Impor selesai')
    await dialog.getByRole('button', { name: 'Tutup' }).click()

    await expect(page.getByRole('row', { name: /Sirup Vanila/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /Gelas 12 oz/ })).toBeVisible()
  })

  test('file dengan format tidak didukung ditolak', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Impor dari Excel' }).click()
    await page.setInputFiles('#import-file', { name: 'catatan.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Impor \d+ baris/ })).toHaveCount(0)
  })
})

test.describe('Export laporan ke Excel dan CSV (ADMIN)', () => {
  test.use({ storageState: ADMIN_STATE })

  const routes = [
    { path: '/harian', label: 'laporan harian', xlsx: /laporan-harian-.*\.xlsx$/ },
    { path: '/bulanan', label: 'rekap bulanan', xlsx: /rekap-bulanan-.*\.xlsx$/ },
    { path: '/laba-rugi', label: 'laba rugi', xlsx: /\.xlsx$/ },
  ]

  for (const route of routes) {
    test(`${route.label}: ekspor .xlsx dan .csv`, async ({ page }) => {
      await openPage(page, route.path)
      for (const [item, pattern] of [
        ['Excel (.xlsx)', route.xlsx],
        ['CSV', /\.csv$/],
      ] as const) {
        const download = page.waitForEvent('download')
        await page.getByRole('button', { name: /^Ekspor/ }).click()
        await page.getByRole('menuitem', { name: item }).click()
        expect((await download).suggestedFilename()).toMatch(pattern)
      }
    })
  }
})

test.describe('Barista', () => {
  test.use({ storageState: BARISTA_STATE })

  test('tidak melihat tombol impor master data', async ({ page }) => {
    await openPage(page, '/master')
    await expect(page.getByRole('button', { name: 'Tambah item' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Impor dari Excel' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Unduh template' })).toHaveCount(0)
  })

  test('ekspor laporan harian oleh barista tidak memuat omzet atau Rupiah', async ({ page }) => {
    await openPage(page, '/harian')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /^Ekspor/ }).click()
    await page.getByRole('menuitem', { name: 'CSV' }).click()
    const file = await (await download).path()
    const content = readFileSync(file, 'utf8')
    expect(content.length).toBeGreaterThan(0)
    // \bRp keeps item codes such as SRP01 from counting as a Rupiah amount.
    expect(content).not.toMatch(/omzet|\bRp\s?\d|1\.500\.000|1500000/i)
  })
})
