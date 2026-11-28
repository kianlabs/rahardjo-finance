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
  test('kategori pengeluaran: tambah, nonaktifkan, dan halaman read-only', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await expect(page.getByText('Pengeluaran Tidak Langsung (Otomatis)')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Input di Rekapan Keuangan' })).toBeVisible()
    await addCategory(page, names.expenseCategory)
    await addCategory(page, SPARE_CATEGORY)
    const item = page.getByRole('listitem').filter({ hasText: SPARE_CATEGORY })
    await item.getByRole('button', { name: 'Nonaktifkan' }).click()
    await expect(item).toContainText('Nonaktif')
  })

  test('pengeluaran otomatis dari Rekapan Keuangan: input Listrik/Air 350.000', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await page.getByRole('button', { name: 'Input di Rekapan Keuangan' }).click()
    await expect(page).toHaveURL(/\/rekapan-keuangan$/)
    await page.getByRole('button', { name: 'Tambah Input Harian' }).click()
    await page.fill('#recap-exp-listrik', '350000')
    await page.fill('#recap-notes', `${names.suffix} tagihan listrik`)
    await page.getByRole('button', { name: 'Simpan rekapan' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    await openPage(page, '/pengeluaran')
    const row = rowWith(page, 'Listrik/Air')
    await expect(row).toContainText('350.000')
  })

  test('daftar pengeluaran bisa dicari menurut kategori', async ({ page }) => {
    await openPage(page, '/pengeluaran')
    await page.getByPlaceholder(/Cari kategori/).fill('kategori-tidak-ada')
    await expect(rowWith(page, 'Listrik/Air')).toHaveCount(0)
    await page.getByPlaceholder(/Cari kategori/).fill('Listrik/Air')
    await expect(rowWith(page, 'Listrik/Air')).toBeVisible()
  })

  test('budget bulan ini: rencana 500.000, realisasi 350.000, sisa 150.000', async ({ page }) => {
    await openPage(page, '/budget')
    await selectOption(page, '#budget-category', /Listrik\/Air/)
    await page.fill('#budget-amount', '500000')
    await page.getByRole('button', { name: 'Simpan rencana' }).click()
    const row = rowWith(page, 'Listrik/Air')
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
    await expect(rowWith(page, 'Listrik/Air')).toContainText('500.000')
  })
})
