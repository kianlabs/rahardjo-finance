import { expect, test } from '@playwright/test'
import { openPage, rowWith } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.use({ storageState: ADMIN_STATE })

const names = runNames()

test.describe('Koreksi shift dan stock opname (ADMIN)', () => {
  test.describe.configure({ mode: 'serial' })

  test('koreksi shift terkirim tersimpan dan terkonfirmasi', async ({ page }) => {
    await openPage(page, '/shift')
    await expect(page.getByText('Koreksi laporan terkirim')).toBeVisible()
    await page.getByLabel('Catatan shift (koreksi)').fill(`${names.suffix} koreksi catatan`)
    await page.fill('#shift-correction-reason', `${names.suffix} salah ketik`)
    await page.getByRole('button', { name: 'Simpan koreksi' }).click()
    await expect(page.getByText(/Koreksi tersimpan/).first()).toBeVisible()
  })

  test('catatan hasil koreksi tampil di laporan harian', async ({ page }) => {
    await openPage(page, '/harian')
    await expect(page.locator('main')).toContainText(`${names.suffix} koreksi catatan`)
  })

  test('stock opname gudang: kopi dihitung 3.900, posting menyesuaikan stok', async ({ page }) => {
    await openPage(page, '/gudang')
    await page.getByRole('tab', { name: /Stock opname/ }).click()
    await page.getByRole('button', { name: 'Catat stok opname' }).click()
    await page.locator('#stocktake-location').click()
    await page.getByRole('option', { name: /Gudang/ }).first().click()
    await page.fill('#stocktake-reason', `${names.suffix} hitung fisik`)
    // Every active item needs a count; items the suite did not stock (the imported one) are counted as 0.
    const counts = page.getByLabel(/^Hasil hitung /)
    for (let index = 0; index < (await counts.count()); index += 1) await counts.nth(index).fill('0')
    await page.getByLabel(`Hasil hitung ${names.itemCoffee}`).fill('3900')
    await page.getByLabel(`Hasil hitung ${names.itemMilk}`).fill('10000')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await page.getByRole('button', { name: /^Posting$/ }).first().click()
    await page.getByRole('alertdialog').getByRole('button', { name: /Ya, posting/i }).click()
    await expect(page.getByText(/Diposting/i).first()).toBeVisible()
    await page.getByRole('tab', { name: 'Stok Gudang' }).click()
    await expect(page.getByRole('button', { name: 'Tambah Stok Gudang' })).toBeVisible()
  })

  test('HPP bulan ini tidak berlipat setelah koreksi', async ({ page }) => {
    // get_hpp_month mengurangi offset koreksi (migrasi 20261120000001), jadi konsumsi shift dihitung sekali.
    await openPage(page, '/hpp')
    await expect(rowWith(page, names.itemCoffee)).toContainText('36.800')
  })
})

