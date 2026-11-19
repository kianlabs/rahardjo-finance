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

/** Reads "Saat ini: 5%" from the rate dialog as a plain percentage (Indonesian decimal comma). */
async function currentRatePercent(page: Page, key: 'incentive_rate' | 'tax_rate'): Promise<number> {
  const hint = await page.locator(`#rate-${key}`).locator('xpath=ancestor::form').innerText()
  const match = /Saat ini:\s*([\d.,]+)%/.exec(hint)
  if (!match) throw new Error(`Tarif ${key} belum diatur di produksi; tes tarif tidak bisa membandingkan.`)
  return Number(match[1].replace(/\./g, '').replace(',', '.'))
}

async function saveRate(page: Page, key: 'incentive_rate' | 'tax_rate', percent: number): Promise<void> {
  await page.fill(`#rate-${key}`, String(percent))
  await page.locator(`#rate-${key}`).locator('xpath=ancestor::form').getByRole('button', { name: 'Simpan' }).click()
  await expect(page.getByText(/disimpan/).first()).toBeVisible()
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
    await expect(main).toContainText(names.expenseCategory)
  })

  test('laba bersih = laba kotor - insentif - pajak - biaya operasional (sesuai tarif tersimpan)', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('button', { name: 'Atur tarif' }).click()
    const incentive = (await currentRatePercent(page, 'incentive_rate')) / 100
    const tax = (await currentRatePercent(page, 'tax_rate')) / 100
    await page.keyboard.press('Escape')
    const net = GROSS - GROSS * incentive - GROSS * tax - EXPENSES
    await expect(page.locator('main')).toContainText(fmt(net))
  })

  test('skenario 40%: HPP 600.000 dan laba kotor 900.000', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('radio', { name: 'Skenario 40%' }).click()
    await expect(page.locator('main')).toContainText('600.000')
    await expect(page.locator('main')).toContainText('900.000')
  })

  test('atur tarif insentif: berubah lalu dikembalikan ke nilai semula', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('button', { name: 'Atur tarif' }).click()
    const original = await currentRatePercent(page, 'incentive_rate')
    try {
      await saveRate(page, 'incentive_rate', original + 1)
      await expect(page.getByText(`Saat ini: ${(original + 1).toLocaleString('id-ID')}%`)).toBeVisible()
    } finally {
      await saveRate(page, 'incentive_rate', original)
    }
    await expect(page.getByText(`Saat ini: ${original.toLocaleString('id-ID')}%`)).toBeVisible()
  })

  test('tarif negatif atau lebih dari 100 ditolak', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await page.getByRole('button', { name: 'Atur tarif' }).click()
    await page.fill('#rate-tax_rate', '150')
    await page.locator('#rate-tax_rate').locator('xpath=ancestor::form').getByRole('button', { name: 'Simpan' }).click()
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  })

  test('laporan keuangan memuat ringkasan bulan ini', async ({ page }) => {
    await openPage(page, '/laporan')
    await expect(page.locator('main')).toContainText(fmt(REVENUE))
    await expect(page.locator('main')).toContainText(fmt(GROSS))
  })
})
