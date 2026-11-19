import { expect, test, type Page } from '@playwright/test'
import { yearMonth } from './support/dates.ts'
import { openPage, rowWith, selectOption } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const names = runNames()
const SPARE_CATEGORY = `${names.suffix} Air`

async function addCategory(page: Page, name: string): Promise<void> {
  await page.fill('#category-name', name)
  await page.locator('form', { has: page.locator('#category-name') }).getByRole('button').click()
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible()
}

test.describe('Pengeluaran dan budget (ADMIN)', () => {
  test('kategori pengeluaran: tambah, nonaktifkan, dan hilang dari pilihan', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await addCategory(page, names.expenseCategory)
    await addCategory(page, SPARE_CATEGORY)
    const item = page.getByRole('listitem').filter({ hasText: SPARE_CATEGORY })
    await item.getByRole('button', { name: 'Nonaktifkan' }).click()
    await expect(item).toContainText('Nonaktif')
    await page.locator('#expense-category').click()
    await expect(page.getByRole('option', { name: SPARE_CATEGORY })).toHaveCount(0)
    await expect(page.getByRole('option', { name: names.expenseCategory })).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('pengeluaran: jumlah kosong ditolak, lalu simpan 350.000', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await selectOption(page, '#expense-category', names.expenseCategory)
    await page.getByRole('button', { name: 'Simpan pengeluaran' }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await page.fill('#expense-amount', '350000')
    await page.fill('#expense-reference', `${names.suffix}-REF`)
    await page.fill('#expense-notes', `${names.suffix} tagihan listrik`)
    await page.getByRole('button', { name: 'Simpan pengeluaran' }).click()
    const row = rowWith(page, names.expenseCategory)
    await expect(row).toContainText('350.000')
    await expect(row).toContainText(`${names.suffix}-REF`)
  })

  test('daftar pengeluaran bisa dicari menurut kategori', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await page.getByPlaceholder(/Cari kategori/).fill('kategori-tidak-ada')
    await expect(rowWith(page, names.expenseCategory)).toHaveCount(0)
    await page.getByPlaceholder(/Cari kategori/).fill(names.expenseCategory)
    await expect(rowWith(page, names.expenseCategory)).toBeVisible()
  })

  test('budget bulan ini: rencana 500.000, realisasi 350.000, sisa 150.000', async ({ page }) => {
    await openPage(page, '/budget')
    await selectOption(page, '#budget-category', names.expenseCategory)
    await page.fill('#budget-amount', '500000')
    await page.getByRole('button', { name: 'Simpan rencana' }).click()
    const row = rowWith(page, names.expenseCategory)
    await expect(row).toContainText('500.000')
    await expect(row).toContainText('350.000')
    await expect(row).toContainText('150.000')
  })

  test('budget bulan depan terpisah: rencana 200.000 tanpa realisasi', async ({ page }) => {
    await openPage(page, '/budget')
    await page.fill('#budget-month', yearMonth(1))
    await expect(rowWith(page, names.expenseCategory)).toHaveCount(0)
    await selectOption(page, '#budget-category', names.expenseCategory)
    await page.fill('#budget-amount', '200000')
    await page.getByRole('button', { name: 'Simpan rencana' }).click()
    const row = rowWith(page, names.expenseCategory)
    await expect(row).toContainText('200.000')
    await expect(row).not.toContainText('350.000')
    await page.fill('#budget-month', yearMonth(0))
    await expect(rowWith(page, names.expenseCategory)).toContainText('500.000')
  })
})
