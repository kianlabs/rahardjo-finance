import { expect, test, type Page } from '@playwright/test'
import { openPage, selectOption } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const names = runNames()

async function openReceiptForm(page: Page): Promise<void> {
  await openPage(page, '/gudang')
  await page.getByRole('tab', { name: /Penerimaan barang/ }).click()
  await page.getByRole('button', { name: 'Catat penerimaan' }).click()
  await selectOption(page, '#receipt-vendor', names.vendorRenamed)
  await page.fill('#receipt-invoice', `${names.suffix}-INV`)
  await page.fill('#receipt-notes', names.receiptNote)
}

async function postFirstDraft(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Posting$/ }).first().click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('alertdialog').getByRole('button', { name: /Ya, posting/i }).click()
  await expect(page.getByText(/Diposting/i).first()).toBeVisible()
}

test.describe('Gudang: penerimaan barang dan transfer (ADMIN)', () => {
  test('harga satuan kosong ditolak', async ({ page }) => {
    await openReceiptForm(page)
    await selectOption(page, '#receipt-item-0', names.codeCoffee)
    await page.fill('#receipt-qty-0', '100')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('penerimaan 1: kopi 3.000 gr @ 100 dan susu 10.000 gr @ 20, lalu posting', async ({ page }) => {
    await openReceiptForm(page)
    await selectOption(page, '#receipt-item-0', names.codeCoffee)
    await page.fill('#receipt-qty-0', '3000')
    await page.fill('#receipt-price-0', '100')
    await page.getByRole('button', { name: 'Tambah baris' }).click()
    await selectOption(page, '#receipt-item-1', names.codeMilk)
    await page.fill('#receipt-qty-1', '10000')
    await page.fill('#receipt-price-1', '20')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await postFirstDraft(page)
    await page.getByRole('tab', { name: 'Stok' }).click()
    await expect(page.getByRole('row', { name: new RegExp(names.itemCoffee) })).toContainText('3.000')
  })

  test('penerimaan 2: 2 kilogram uji (= 2.000 gr) @ 250.000 per satuan pembelian', async ({ page }) => {
    await openReceiptForm(page)
    await selectOption(page, '#receipt-item-0', names.codeCoffee)
    await selectOption(page, '#receipt-unit-0', new RegExp(names.unitSymbol))
    await page.fill('#receipt-qty-0', '2')
    await page.fill('#receipt-price-0', '250000')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await postFirstDraft(page)
    await page.getByRole('tab', { name: 'Stok' }).click()
    await expect(page.getByRole('row', { name: new RegExp(names.itemCoffee) })).toContainText('5.000')
    await expect(page.getByRole('row', { name: new RegExp(names.itemMilk) })).toContainText('10.000')
  })

  test('transfer 1.000 gr ke bar, dan transfer melebihi stok diblok', async ({ page }) => {
    await openPage(page, '/gudang')
    const row = page.getByRole('row', { name: new RegExp(names.itemCoffee) })
    await row.getByRole('button', { name: /Ambil/ }).click()
    await page.fill('#transfer-qty', '1000')
    await page.fill('#transfer-notes', `${names.suffix} transfer`)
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
