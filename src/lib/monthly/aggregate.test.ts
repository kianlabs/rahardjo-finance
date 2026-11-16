import { describe, expect, it } from 'vitest'
import { aggregateMonthlyUsage, calcMonthlySummary } from './aggregate'
import type { ItemBaseInfo, ShiftReportLineInfo } from './types'

const mockItems: ItemBaseInfo[] = [
  {
    id: 'item-1',
    code: 'BEANS',
    name: 'Espresso Blend',
    categoryId: 'cat-1',
    categoryName: 'Biji Kopi',
    baseUnitId: 'u-gr',
    unitSymbol: 'gr',
    monthlyUsageLimit: 1000,
    monthlyWarningThreshold: 800,
    isActive: true,
  },
  {
    id: 'item-2',
    code: 'MILK',
    name: 'Fresh Milk',
    categoryId: 'cat-2',
    categoryName: 'Dairy',
    baseUnitId: 'u-ml',
    unitSymbol: 'ml',
    monthlyUsageLimit: 5000,
    monthlyWarningThreshold: 4000,
    isActive: true,
  },
  {
    id: 'item-3',
    code: 'SYRUP',
    name: 'Vanilla Syrup',
    categoryId: 'cat-3',
    categoryName: 'Sirup',
    baseUnitId: 'u-ml',
    unitSymbol: 'ml',
    monthlyUsageLimit: null,
    monthlyWarningThreshold: null,
    isActive: true,
  },
]

describe('aggregateMonthlyUsage', () => {
  it('accumulates sold and calibration for total usage and separates waste', () => {
    const lines: ShiftReportLineInfo[] = [
      {
        shiftReportId: 'rep-1',
        itemId: 'item-1',
        soldQty: 450.5,
        calibrationQty: 50.25,
        wasteQty: 10,
      },
      {
        shiftReportId: 'rep-2',
        itemId: 'item-1',
        soldQty: 300.25,
        calibrationQty: 25.1,
        wasteQty: 5.5,
      },
      {
        shiftReportId: 'rep-1',
        itemId: 'item-2',
        soldQty: 5100,
        calibrationQty: 100,
        wasteQty: 20,
      },
    ]

    const result = aggregateMonthlyUsage(mockItems, lines)

    // item-1: sold: 750.75, cal: 75.35, waste: 15.5
    // totalUsage = 750.75 + 75.35 = 826.1
    // limit: 1000, threshold: 800 -> totalUsage (826.1) >= threshold (800) -> WARNING
    const item1 = result.find((r) => r.itemId === 'item-1')!
    expect(item1.soldQty).toBe(750.75)
    expect(item1.calibrationQty).toBe(75.35)
    expect(item1.wasteQty).toBe(15.5)
    expect(item1.totalUsage).toBe(826.1)
    expect(item1.status).toBe('WARNING')
    expect(item1.percentageOfLimit).toBe(82.61)

    // item-2: totalUsage = 5100 + 100 = 5200 >= 5000 (limit) -> OVER_LIMIT
    const item2 = result.find((r) => r.itemId === 'item-2')!
    expect(item2.totalUsage).toBe(5200)
    expect(item2.status).toBe('OVER_LIMIT')
    expect(item2.percentageOfLimit).toBe(104)

    // item-3: no lines -> 0 usage, limit null -> NO_LIMIT
    const item3 = result.find((r) => r.itemId === 'item-3')!
    expect(item3.soldQty).toBe(0)
    expect(item3.calibrationQty).toBe(0)
    expect(item3.wasteQty).toBe(0)
    expect(item3.totalUsage).toBe(0)
    expect(item3.status).toBe('NO_LIMIT')
    expect(item3.percentageOfLimit).toBeNull()
  })

  it('accurately rounds floating point sums to 3 decimals', () => {
    const lines: ShiftReportLineInfo[] = [
      {
        shiftReportId: 'rep-1',
        itemId: 'item-1',
        soldQty: 0.1005,
        calibrationQty: 0.2004,
        wasteQty: 0.0003,
      },
    ]

    const result = aggregateMonthlyUsage(mockItems, lines)
    const item1 = result.find((r) => r.itemId === 'item-1')!
    expect(item1.soldQty).toBe(0.101)
    expect(item1.calibrationQty).toBe(0.2)
    expect(item1.totalUsage).toBe(0.301)
  })

  it('computes summary statistics accurately', () => {
    const lines: ShiftReportLineInfo[] = [
      // item-1 in warning
      { shiftReportId: 'rep-1', itemId: 'item-1', soldQty: 800, calibrationQty: 0, wasteQty: 0 },
      // item-2 over limit
      { shiftReportId: 'rep-1', itemId: 'item-2', soldQty: 5500, calibrationQty: 0, wasteQty: 0 },
    ]

    const result = aggregateMonthlyUsage(mockItems, lines)
    const summary = calcMonthlySummary(result)

    expect(summary.totalActiveItems).toBe(3)
    expect(summary.warningCount).toBe(1)
    expect(summary.overLimitCount).toBe(1)
    expect(summary.noLimitCount).toBe(1)
    expect(summary.safeCount).toBe(0)
  })
})
