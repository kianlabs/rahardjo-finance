import { expect, test } from '@playwright/test'
import { openPage, rowWith } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const names = runNames()

test.describe('Pembelian dan pembayaran (ADMIN)', () => {
  test('pembelian tanpa baris lengkap ditolak', async ({ page }) => {
    await openPage(page, '/pembelian')
    await page.getByRole('button', { name: 'Pembelian baru' }).click()
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('draf 10 x 120.000 = 1.200.000, bayar 500.000, sisa 700.000', async ({ page }) => {
    await openPage(page, '/pembelian')
    await page.getByRole('button', { name: 'Pembelian baru' }).click()
    await page.locator('#purchase-vendor').click()
    await page.getByRole('option', { name: names.vendorRenamed }).click()
    await page.locator('#purchase-line-0-item').click()
    await page.getByRole('option', { name: new RegExp(names.itemCoffee) }).click()
    await page.fill('#purchase-line-0-qty', '10')
    await page.fill('#purchase-line-0-price', '120000')
    await page.fill('#purchase-notes', `${names.suffix} pesanan`)
    await expect(page.getByRole('dialog')).toContainText('1.200.000')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    const row = rowWith(page, names.vendorRenamed)
    await expect(row).toContainText('1.200.000')
    await expect(row).toContainText('Draf')
    await row.getByRole('button', { name: 'Bayar' }).click()
    await page.fill('#payment-amount', '500000')
    await page.fill('#payment-reference', `${names.suffix}-BAYAR1`)
    await page.getByRole('button', { name: 'Catat pembayaran' }).click()
    await expect(row).toContainText('700.000')
  })

  test('status diubah ke Dipesan, pelunasan membuat sisa 0', async ({ page }) => {
    await openPage(page, '/pembelian')
    const row = rowWith(page, names.vendorRenamed)
    await row.getByRole('button', { name: /Ubah status pembelian/ }).click()
    await page.getByRole('menuitemradio', { name: 'Dipesan' }).click()
    await expect(row).toContainText('Dipesan')
    await row.getByRole('button', { name: 'Bayar' }).click()
    await page.fill('#payment-amount', '700000')
    await page.getByRole('button', { name: 'Catat pembayaran' }).click()
    await expect(row.getByRole('cell').nth(3)).toContainText('1.200.000')
    await expect(row.getByRole('cell').nth(4)).toContainText('0')
  })

  test('pembelian tidak menambah stok gudang (kopi tetap 4.000 gr)', async ({ page }) => {
    await openPage(page, '/gudang')
    await expect(page.getByRole('row', { name: new RegExp(names.itemCoffee) })).toContainText('4.000')
  })
})
