import { expect, test, type Page } from '@playwright/test'
import { dialogSave, openPage, rowWith, selectOption } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: ADMIN_STATE })

const names = runNames()

async function addItem(
  page: Page,
  item: { code: string; name: string; min: string; cost: string; limit?: string },
): Promise<void> {
  await page.getByRole('button', { name: 'Tambah item' }).click()
  await page.fill('#item-code', item.code)
  await page.fill('#item-name', item.name)
  await selectOption(page, '#item-category', names.categoryRenamed)
  await selectOption(page, '#item-base-unit', /^gr · Gram/)
  await page.fill('#item-min-stock', item.min)
  await page.fill('#item-cost', item.cost)
  if (item.limit) await page.fill('#item-limit', item.limit)
  await dialogSave(page).click()
  await expect(rowWith(page, item.name)).toBeVisible()
}

test.describe('Master data item dan konversi (ADMIN)', () => {
  test('form item kosong tidak tersimpan', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Tambah item' }).click()
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('tambah item kopi (harga acuan 100) dan susu (harga acuan 20)', async ({ page }) => {
    await openPage(page, '/master')
    await addItem(page, { code: names.codeCoffee, name: names.itemCoffee, min: '500', cost: '100' })
    await addItem(page, { code: names.codeMilk, name: names.itemMilk, min: '2000', cost: '20' })
    await expect(rowWith(page, names.itemCoffee)).toContainText(names.categoryRenamed)
  })

  test('kode item yang sama ditolak', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: 'Tambah item' }).click()
    await page.fill('#item-code', names.codeCoffee)
    await page.fill('#item-name', `${names.itemCoffee} kembar`)
    await selectOption(page, '#item-category', names.categoryRenamed)
    await selectOption(page, '#item-base-unit', /^gr · Gram/)
    await dialogSave(page).click()
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('ubah item: stok minimum dan batas pemakaian', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('button', { name: `Ubah ${names.itemCoffee}` }).click()
    await page.fill('#item-min-stock', '800')
    await page.fill('#item-limit', '90000')
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(rowWith(page, names.itemCoffee)).toContainText('800')
    await expect(rowWith(page, names.itemCoffee)).toContainText('90.000')
  })

  test('nonaktifkan lalu aktifkan kembali item susu', async ({ page }) => {
    await openPage(page, '/master')
    const row = rowWith(page, names.itemMilk)
    await row.getByRole('button', { name: 'Nonaktifkan' }).click()
    await expect(row).toContainText('Nonaktif')
    await row.getByRole('button', { name: 'Aktifkan', exact: true }).click()
    await expect(row.getByText('Aktif', { exact: true })).toBeVisible()
  })

  test('tabel item bisa dicari dan diurutkan menurut nama', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByPlaceholder(/Cari kode/).fill(`${names.suffix.slice(0, 7)} Biji`)
    await expect(rowWith(page, names.itemCoffee)).toBeVisible()
    await expect(rowWith(page, names.itemMilk)).toHaveCount(0)
    await page.getByPlaceholder(/Cari kode/).fill('')
    const order = async (): Promise<string[]> => page.getByRole('row').allInnerTexts()
    const positions = async (): Promise<[number, number]> => {
      const rows = await order()
      return [rows.findIndex((row) => row.includes(names.itemCoffee)), rows.findIndex((row) => row.includes(names.itemMilk))]
    }
    await page.getByRole('button', { name: /^Nama/ }).click()
    await expect.poll(async () => (await positions()).every((index) => index > 0)).toBe(true)
    const [coffeeAsc, milkAsc] = await positions()
    expect(coffeeAsc).toBeLessThan(milkAsc)
    await page.getByRole('button', { name: /^Nama/ }).click()
    await expect.poll(async () => {
      const [coffee, milk] = await positions()
      return coffee > milk
    }).toBe(true)
  })

  test('konversi: 1 kilogram uji = 1.000 gr untuk item kopi', async ({ page }) => {
    await openPage(page, '/master')
    await page.getByRole('tab', { name: /Konversi/ }).click()
    await page.getByRole('button', { name: 'Tambah konversi' }).click()
    await selectOption(page, '#conversion-item', names.itemCoffee)
    await selectOption(page, '#conversion-from-unit', new RegExp(names.unitSymbol))
    await page.fill('#conversion-multiplier', '1000')
    await dialogSave(page).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    const row = rowWith(page, names.itemCoffee)
    await expect(row).toContainText(`1 ${names.unitSymbol}`)
    await expect(row).toContainText('1.000 gr')
  })
})
