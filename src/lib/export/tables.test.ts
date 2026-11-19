import { describe, expect, it } from 'vitest'
import type { DailyItemRow } from '../daily/aggregate'
import type { DailyRevenueSummary } from '../daily/revenue'
import { pnlNetProfit, type PnlView } from '../finance/calc'
import type { MonthlyItemUsage } from '../monthly/types'
import {
  buildDailyTable,
  buildDailyTables,
  buildFinanceTables,
  buildMonthlyTable,
} from './tables'

const dailyItem: DailyItemRow = {
  itemId: 'i1',
  itemCode: 'BB-01',
  itemName: 'Biji Kopi',
  unitSymbol: 'gr',
  openingQty: 10,
  incoming1Qty: 5,
  incoming2Qty: 0,
  soldQty: 3.5,
  calibrationQty: 0.2,
  wasteQty: 0.1,
  wasteReasons: [],
  closingQty: 11.2,
  hasMismatch: true,
  mismatchMessage: null,
}

const revenue: DailyRevenueSummary = {
  shifts: [
    { shiftCode: 'SHIFT_1', shiftName: 'Shift 1', status: 'SUBMITTED', amount: 700000, isDraft: false },
    { shiftCode: 'SHIFT_2', shiftName: 'Shift 2', status: 'DRAFT', amount: null, isDraft: false },
  ],
  totalFinal: 700000,
}

describe('buildDailyTable', () => {
  it('should keep numbers as numbers and fall back for empty reasons and messages', () => {
    const table = buildDailyTable([dailyItem])
    expect(table.headers).toHaveLength(13)
    expect(table.rows[0]).toEqual([1, 'BB-01', 'Biji Kopi', 'gr', 10, 5, 0, 3.5, 0.2, 0.1, 11.2, '-', 'Mismatch'])
  })
})

describe('buildDailyTables', () => {
  it('should not include revenue by default', () => {
    expect(buildDailyTables([dailyItem], { revenue })).toHaveLength(1)
  })

  it('should not include revenue when showRevenue is false', () => {
    expect(buildDailyTables([dailyItem], { showRevenue: false, revenue })).toHaveLength(1)
  })

  it('should not include revenue when showRevenue is true but there is no revenue data', () => {
    expect(buildDailyTables([dailyItem], { showRevenue: true, revenue: null })).toHaveLength(1)
  })

  it('should add an Omzet table when showRevenue is true', () => {
    const tables = buildDailyTables([dailyItem], { showRevenue: true, revenue })
    expect(tables.map((t) => t.name)).toEqual(['Rekap harian', 'Omzet'])
    expect(tables[1].rows).toEqual([
      ['Shift 1', 'SUBMITTED', 700000],
      ['Shift 2', 'DRAFT', null],
      ['Total shift final', '', 700000],
    ])
  })
})

describe('buildMonthlyTable', () => {
  const usage: MonthlyItemUsage = {
    itemId: 'i1',
    itemCode: 'BB-01',
    itemName: 'Biji Kopi',
    categoryId: null,
    categoryName: '',
    unitSymbol: 'gr',
    soldQty: 1,
    calibrationQty: 0,
    wasteQty: 0,
    totalUsage: 1,
    monthlyUsageLimit: null,
    monthlyWarningThreshold: null,
    percentageOfLimit: 12.34,
    status: 'NO_LIMIT',
  }

  it('should contain no money columns and use placeholders for missing values', () => {
    const table = buildMonthlyTable([usage])
    expect(table.headers.join(' ')).not.toMatch(/Rp|Harga|Omzet|HPP/)
    expect(table.rows[0]).toEqual([1, 'BB-01', 'Biji Kopi', '-', 'gr', 1, 0, 0, 1, '-', '-', '12.3%', 'NO_LIMIT'])
  })
})

describe('buildFinanceTables', () => {
  const pnl: PnlView = {
    recordedRevenue: 1000,
    comparison40: 400,
    items: [{ itemId: 'i', itemName: 'Susu', consumedBaseQty: 2, weightedAverageCost: null, actualHpp: null }],
    hppStatus: 'missing_cost',
    missingItemIds: ['i'],
    actualHpp: null,
    grossProfit: null,
    incentiveRate: 0.05,
    taxRate: null,
    incentive: null,
    tax: null,
    profitAfterIncentiveAndTax: null,
    otherExpenses: 0,
  }

  it('should build a summary table plus an item table', () => {
    const tables = buildFinanceTables(pnl, 'November 2026')
    expect(tables.map((t) => t.name)).toEqual(['Ringkasan', 'Rincian HPP Item'])
    expect(tables[0].rows[0]).toEqual(['Periode', 'November 2026', 'Bulan laporan'])
    expect(tables[0].rows).toContainEqual(['Tarif Insentif', '5.0%', 'Persentase insentif dari laba kotor'])
    expect(tables[0].rows).toContainEqual(['Tarif Pajak', 'Belum diatur', 'Persentase pajak dari laba kotor'])
    expect(tables[1].rows[0]).toEqual([1, 'Susu', 2, 'Belum ada biaya', 'Belum dihitung'])
  })

  it('should export laba bersih using the shared net profit function', () => {
    const ready = { ...pnl, profitAfterIncentiveAndTax: 206550, otherExpenses: 40 }
    const row = buildFinanceTables(ready)[0].rows.find((r) => r[0] === 'Laba bersih')
    expect(row?.[1]).toBe(pnlNetProfit(ready))
    expect(row?.[1]).toBe(206510)
    const pending = buildFinanceTables(pnl)[0].rows.find((r) => r[0] === 'Laba bersih')
    expect(pending?.[1]).toBe('Belum dihitung')
  })
  it('should omit the item table when there are no items', () => {
    expect(buildFinanceTables({ ...pnl, items: [] })).toHaveLength(1)
  })
})
