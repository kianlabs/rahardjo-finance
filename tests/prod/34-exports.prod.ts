import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openPage } from './support/helpers.ts'
import { ADMIN_STATE, runNames } from './support/state.ts'

test.use({ storageState: ADMIN_STATE })

const names = runNames()

type Format = 'Excel (.xlsx)' | 'CSV'

async function exportAs(page: Page, format: Format): Promise<{ file: string; name: string }> {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Ekspor/ }).click()
  await page.getByRole('menuitem', { name: format }).click()
  const result = await download
  return { file: await result.path(), name: result.suggestedFilename() }
}

const ROUTES = [
  { path: '/harian', label: 'laporan harian', xlsx: /laporan-harian-.*\.xlsx$/, csv: /laporan-harian-.*\.csv$/ },
  { path: '/bulanan', label: 'rekap bulanan', xlsx: /rekap-bulanan-.*\.xlsx$/, csv: /rekap-bulanan-.*\.csv$/ },
  { path: '/laba-rugi', label: 'laba rugi', xlsx: /laporan-keuangan-.*\.xlsx$/, csv: /laporan-keuangan-.*\.csv$/ },
  { path: '/laporan', label: 'laporan keuangan', xlsx: /laporan-keuangan-.*\.xlsx$/, csv: /laporan-keuangan-.*\.csv$/ },
] as const

test.describe('Ekspor laporan ke Excel dan CSV (ADMIN)', () => {
  for (const route of ROUTES) {
    test(`${route.label}: ekspor .xlsx (arsip zip valid) dan .csv`, async ({ page }) => {
      await openPage(page, route.path)
      const xlsx = await exportAs(page, 'Excel (.xlsx)')
      expect(xlsx.name).toMatch(route.xlsx)
      expect(readFileSync(xlsx.file).subarray(0, 2).toString('latin1')).toBe('PK')
      const csv = await exportAs(page, 'CSV')
      expect(csv.name).toMatch(route.csv)
      expect(readFileSync(csv.file, 'utf8').length).toBeGreaterThan(20)
    })
  }

  test('CSV laporan harian memuat item uji dan pemakaian', async ({ page }) => {
    await openPage(page, '/harian')
    const csv = readFileSync((await exportAs(page, 'CSV')).file, 'utf8')
    expect(csv).toContain(names.itemCoffee)
    expect(csv).toMatch(new RegExp(`${names.itemCoffee}.*200`))
  })

  test('CSV laporan keuangan memuat HPP dan laba kotor yang dihitung', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    const csv = readFileSync((await exportAs(page, 'CSV')).file, 'utf8')
    expect(csv).toMatch(/36\.?800/)
    expect(csv).toMatch(/1\.?463\.?200/)
  })
})
