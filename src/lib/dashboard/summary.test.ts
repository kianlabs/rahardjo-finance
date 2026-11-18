import { describe, expect, it } from 'vitest'
import type { MonthlyItemUsage } from '../monthly/types'
import type { GroupedStockItem } from '../../types/warehouse'
import { buildDashboardModel, sumRevenue } from './summary'

function usage(partial: Partial<MonthlyItemUsage> & Pick<MonthlyItemUsage, 'itemId' | 'status'>): MonthlyItemUsage {
  return {
    itemCode: partial.itemId,
    itemName: partial.itemName ?? partial.itemId,
    categoryId: null,
    categoryName: 'Bahan',
    unitSymbol: 'gr',
    soldQty: 0,
    calibrationQty: 0,
    wasteQty: 0,
    totalUsage: 0,
    monthlyUsageLimit: 100,
    monthlyWarningThreshold: 80,
    percentageOfLimit: 0,
    ...partial,
  }
}

function stock(partial: Partial<GroupedStockItem> & Pick<GroupedStockItem, 'itemId' | 'status'>): GroupedStockItem {
  return {
    itemCode: partial.itemId,
    itemName: partial.itemName ?? partial.itemId,
    categoryName: 'Bahan',
    baseUnit: 'gr',
    baseUnitId: 'u',
    warehouseStock: 0,
    barStock: 0,
    totalStock: 0,
    minStockAlert: 0,
    ...partial,
  }
}

describe('dashboard summary', () => {
  it('sums shift revenue and treats an empty month as zero', () => {
    expect(sumRevenue([])).toBe(0)
    expect(sumRevenue([1000.1, 2000.2])).toBe(3000.3)
  })

  it('keeps only usage and stock alerts, with the more urgent status first', () => {
    const model = buildDashboardModel({
      yearMonth: '2026-11',
      revenueAmounts: [1500],
      stockItems: [
        stock({ itemId: 'a', itemName: 'Susu', status: 'restock', totalStock: 2 }),
        stock({ itemId: 'b', itemName: 'Gula', status: 'aman', totalStock: 10 }),
        stock({ itemId: 'c', itemName: 'Beans', status: 'habis', totalStock: 0 }),
      ],
      usage: [
        usage({ itemId: 'safe', status: 'SAFE', itemName: 'Aman' }),
        usage({ itemId: 'warn', status: 'WARNING', itemName: 'Sirup', totalUsage: 90, percentageOfLimit: 90 }),
        usage({ itemId: 'over', status: 'OVER_LIMIT', itemName: 'Beans', totalUsage: 120, percentageOfLimit: 120 }),
        usage({ itemId: 'none', status: 'NO_LIMIT', itemName: 'Es', monthlyUsageLimit: null, percentageOfLimit: null }),
      ],
    })

    expect(model.monthLabel).toBe('November 2026')
    expect(model.revenue).toBe(1500)
    expect(model.stock).toEqual({
      totalItems: 3,
      safeCount: 1,
      needRestockCount: 1,
      outOfStockCount: 1,
    })
    expect(model.usageAlerts.map((item) => item.itemId)).toEqual(['over', 'warn'])
    expect(model.stockAlerts.map((item) => item.itemId)).toEqual(['c', 'a'])
  })

it('passes through previous-month revenue and consumption flag', () => {
    const model = buildDashboardModel({
      yearMonth: '2026-11',
      revenueAmounts: [1000],
      stockItems: [],
      usage: [],
      prevRevenueAmounts: [800],
      hasConsumption: true,
    })
    expect(model.prevRevenue).toBe(800)
    expect(model.prevMonthLabel).toBe('Oktober 2026')
    expect(model.hasConsumption).toBe(true)

    const noPrev = buildDashboardModel({
      yearMonth: '2026-11',
      revenueAmounts: [],
      stockItems: [],
      usage: [],
    })
    expect(noPrev.prevRevenue).toBeNull()
    expect(noPrev.prevMonthLabel).toBeNull()
    expect(noPrev.hasConsumption).toBe(false)
  })

  it('includes today shift statuses when provided', () => {
    const model = buildDashboardModel({
      yearMonth: '2026-11',
      revenueAmounts: [],
      stockItems: [],
      usage: [],
      todayShifts: [
        {
          shiftCode: 'SHIFT_1',
          shiftName: 'Shift 1 (Pagi)',
          status: 'SUBMITTED',
          inchargeName: 'Budi Barista',
          submittedAt: '2026-11-17T15:05:00Z',
        },
        {
          shiftCode: 'SHIFT_2',
          shiftName: 'Shift 2 (Sore)',
          status: 'DRAFT',
          inchargeName: 'Andi Barista',
          submittedAt: null,
        },
      ],
    })

    expect(model.revenue).toBe(0)
    expect(model.todayShifts).toHaveLength(2)
    expect(model.todayShifts[0].status).toBe('SUBMITTED')
    expect(model.todayShifts[0].inchargeName).toBe('Budi Barista')
    expect(model.todayShifts[1].status).toBe('DRAFT')
  })
})
