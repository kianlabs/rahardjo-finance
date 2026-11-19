import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { dialogSave, openPage, rowWith } from './support/helpers.ts'
import { BARISTA_STATE, runNames } from './support/state.ts'

test.use({ storageState: BARISTA_STATE })

const names = runNames()
const BARISTA_VENDOR = `${names.suffix} Vendor Barista`

test.describe('Barista: master data terbatas', () => {
  test('tidak melihat impor, template, harga acuan, dan batas pemakaian', async ({ page }) => {
    await openPage(page, '/master')
    await expect(page.getByRole('button', { name: 'Tambah item' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Impor dari Excel' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Unduh template' })).toHaveCount(0)
    await expect(page.getByRole('columnheader', { name: /Harga acuan/ })).toHaveCount(0)
    await expect(page.getByRole('columnheader', { name: /Batas/ })).toHaveCount(0)
  })

  test('form item barista tidak memuat kolom keuangan', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Tambah item' }).click()
    await expect(page.locator('#item-code')).toBeVisible()
    await expect(page.locator('#item-cost')).toHaveCount(0)
    await expect(page.locator('#item-limit')).toHaveCount(0)
    await page.keyboard.press('Escape')
  })

  test('konversi satuan hanya baca untuk barista', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('tab', { name: /Konversi/ }).click()
    await expect(page.getByText(/hanya diubah Admin/).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tambah konversi' })).toHaveCount(0)
  })

  test('barista boleh menambah vendor', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('tab', { name: /Vendor/ }).click()
    await page.getByRole('button', { name: 'Tambah vendor' }).click()
    await page.fill('#vendor-name', BARISTA_VENDOR)
    await dialogSave(page).click()
    await expect(rowWith(page, BARISTA_VENDOR)).toBeVisible()
  })

  test('ekspor laporan harian oleh barista tidak memuat omzet atau Rupiah', async ({ page }) => {
    await openPage(page, '/harian')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /^Ekspor/ }).click()
    await page.getByRole('menuitem', { name: 'CSV' }).click()
    const content = readFileSync(await (await download).path(), 'utf8')
    expect(content.length).toBeGreaterThan(0)
    expect(content).not.toMatch(/omzet|\bRp\s?\d|1\.500\.000|1500000/i)
  })
})
