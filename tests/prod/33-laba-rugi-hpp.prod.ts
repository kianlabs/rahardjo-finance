import { expect, test, type Page } from '@playwright/test'
import { openPage, rowWith } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.use({ storageState: ADMIN_STATE })

const names = runNames()
// Kopi: 3.000 gr @ Rp 100 + 2 kg (2.000 gr) @ Rp 250.000/kg (Rp 250/gr) => (300.000 + 500.000) / 5.000 = Rp 160/gr.
const HPP_PER_GR = 160
const USED_QTY = 230
const REVENUE = 1_500_000
const EXPENSES = 350_000
const HPP = HPP_PER_GR * USED_QTY
const GROSS = REVENUE - HPP

const fmt = (value: number): string => Math.round(value).toLocaleString('id-ID')

/** Reads "Saat ini: Rp 500.000" from the monthly incentive dialog as a plain number. */
async function currentIncentiveAmount(page: Page): Promise<number> {
  const hint = await page.locator('#monthly-incentive-amount').locator('xpath=ancestor::form').innerText()
  const match = /Saat ini:\s*Rp\s*([\d.]+)/.exec(hint)
  if (!match) return 0
  return Number(match[1].replace(/\./g, ''))
}

async function saveIncentive(page: Page, amount: number): Promise<void> {
  const dialog = page.getByRole('dialog')
  await dialog.locator('#monthly-incentive-amount').fill(String(amount))
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(dialog).toBeHidden()
}

test.describe('Laba rugi dan HPP (ADMIN)', () => {
  test('HPP per item memakai harga penerimaan rata-rata tertimbang, bukan harga acuan', async ({ page }) => {
    await openPage(page, '/hpp')
    await expect(page.getByText('HPP aktual belum bisa dihitung')).toHaveCount(0)
    const row = rowWith(page, names.itemCoffee)
    await expect(row).toContainText(String(USED_QTY))
    await expect(row).toContainText(fmt(HPP_PER_GR))
    await expect(row).toContainText(fmt(HPP))
    await expect(page.getByRole('alert').filter({ hasText: /Gagal/ })).toHaveCount(0)
  })

  test('laba rugi aktual: omzet, HPP, laba kotor, dan biaya operasional', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    const main = page.locator('main')
    await expect(main).toContainText(fmt(REVENUE))
    await expect(main).toContainText(fmt(HPP))
    await expect(main).toContainText(fmt(GROSS))
    await expect(main).toContainText(fmt(EXPENSES))
    await expect(main).toContainText('Listrik/Air')
  })

  test('laba bersih = laba kotor - insentif manual - pajak Rekapan - biaya operasional', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await expect(page.getByRole('row', { name: /Insentif \(manual\)/ })).toBeVisible()
    const taxRowText = await page.getByRole('row', { name: /Pajak \(dari Rekapan Keuangan\)/ }).innerText()
    const taxMatch = /Rp\s*([\d.]+)/.exec(taxRowText)
    const tax = taxMatch ? Number(taxMatch[1].replace(/\./g, '')) : 0

    await page.getByRole('button', { name: 'Atur insentif' }).click()
    const incentive = await currentIncentiveAmount(page)
    await page.keyboard.press('Escape')

    const net = GROSS - incentive - tax - EXPENSES
    await expect(page.getByRole('row', { name: /Laba bersih/ })).toContainText(fmt(net))
  })

  test('skenario 40%: HPP 600.000 dan laba kotor 900.000', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('radio', { name: 'Skenario 40%' }).click()
    await expect(page.locator('main')).toContainText('600.000')
    await expect(page.locator('main')).toContainText('900.000')
  })

  test('atur insentif manual: berubah lalu dikembalikan ke nilai semula', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('button', { name: 'Atur insentif' }).click()
    const original = await currentIncentiveAmount(page)
    const updated = original + 50_000
    try {
      await saveIncentive(page, updated)
      await expect(page.getByRole('row', { name: /Insentif \(manual\)/ })).toContainText(fmt(updated))
    } finally {
      await page.getByRole('button', { name: 'Atur insentif' }).click()
      await saveIncentive(page, original)
    }
    await expect(page.getByRole('row', { name: /Insentif \(manual\)/ })).toContainText(fmt(original))
  })

  test('insentif negatif ditolak', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('button', { name: 'Atur insentif' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('#monthly-incentive-amount').fill('-50000')
    await dialog.getByRole('button', { name: 'Simpan' }).click()
    await expect(dialog.getByRole('alert')).toBeVisible()
  })

  test('laporan keuangan memuat ringkasan bulan ini', async ({ page }) => {
    await openPage(page, '/laporan')
    await expect(page.locator('main')).toContainText(fmt(REVENUE))
    await expect(page.locator('main')).toContainText(fmt(GROSS))
  })
})
