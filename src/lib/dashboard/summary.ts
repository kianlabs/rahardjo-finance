import { formatMonthIndonesian, getPreviousYearMonth } from '../monthly/dateUtils'
import type { MonthlyItemUsage } from '../monthly/types'
import type { GroupedStockItem } from '../../types/warehouse'
import { calculateStockSummary } from '../warehouse/mapStock'

export interface DashboardStockSlice {
  totalItems: number
  safeCount: number
  needRestockCount: number
  outOfStockCount: number
}

export interface DashboardUsageAlert {
  itemId: string
  itemName: string
  unitSymbol: string
  totalUsage: number
  monthlyUsageLimit: number
  percentageOfLimit: number | null
  status: 'OVER_LIMIT' | 'WARNING'
}

export interface DashboardStockAlert {
  itemId: string
  itemName: string
  baseUnit: string
  totalStock: number
  status: 'habis' | 'restock'
}

export interface TodayShiftStatus {
  shiftCode: 'SHIFT_1' | 'SHIFT_2'
  shiftName: string
  status: 'NOT_CREATED' | 'DRAFT' | 'SUBMITTED' | 'LOCKED'
  inchargeName: string
  submittedAt: string | null
}

export interface DashboardModel {
  monthLabel: string
  revenue: number
  /** Pendapatan bulan lalu (null bila gagal dimuat — bukan nol). */
  prevRevenue: number | null
  prevMonthLabel: string | null
  /** Ada baris pemakaian shift bulan ini (syarat HPP bisa dihitung). */
  hasConsumption: boolean
  stock: DashboardStockSlice
  usageAlerts: DashboardUsageAlert[]
  stockAlerts: DashboardStockAlert[]
  todayShifts: TodayShiftStatus[]
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function sumRevenue(amounts: number[]): number {
  return roundMoney(amounts.reduce((sum, amount) => sum + (Number(amount) || 0), 0))
}

export function buildDashboardModel(input: {
  yearMonth: string
  revenueAmounts: number[]
  stockItems: GroupedStockItem[]
  usage: MonthlyItemUsage[]
  todayShifts?: TodayShiftStatus[]
  prevRevenueAmounts?: number[]
  hasConsumption?: boolean
}): DashboardModel {
  const summary = calculateStockSummary(input.stockItems)
  const usageAlerts: DashboardUsageAlert[] = input.usage
    .filter(
      (item): item is MonthlyItemUsage & { status: 'OVER_LIMIT' | 'WARNING'; monthlyUsageLimit: number } =>
        (item.status === 'OVER_LIMIT' || item.status === 'WARNING') && item.monthlyUsageLimit !== null,
    )
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'OVER_LIMIT' ? -1 : 1
      return (b.percentageOfLimit ?? 0) - (a.percentageOfLimit ?? 0)
    })
    .slice(0, 4)
    .map((item) => ({
      itemId: item.itemId,
      itemName: item.itemName,
      unitSymbol: item.unitSymbol,
      totalUsage: item.totalUsage,
      monthlyUsageLimit: item.monthlyUsageLimit,
      percentageOfLimit: item.percentageOfLimit,
      status: item.status,
    }))

  const stockAlerts: DashboardStockAlert[] = input.stockItems
    .filter((item): item is GroupedStockItem & { status: 'habis' | 'restock' } =>
      item.status === 'habis' || item.status === 'restock',
    )
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'habis' ? -1 : 1
      return a.itemName.localeCompare(b.itemName, 'id')
    })
    .slice(0, 4)
    .map((item) => ({
      itemId: item.itemId,
      itemName: item.itemName,
      baseUnit: item.baseUnit,
      totalStock: item.totalStock,
      status: item.status,
    }))

  const prevRevenue =
    input.prevRevenueAmounts === undefined ? null : sumRevenue(input.prevRevenueAmounts)

  return {
    monthLabel: formatMonthIndonesian(input.yearMonth),
    revenue: sumRevenue(input.revenueAmounts),
    prevRevenue,
    prevMonthLabel:
      input.prevRevenueAmounts === undefined
        ? null
        : formatMonthIndonesian(getPreviousYearMonth(input.yearMonth)),
    hasConsumption: input.hasConsumption ?? false,
    stock: {
      totalItems: summary.totalItems,
      safeCount: summary.safeCount,
      needRestockCount: summary.needRestockCount,
      outOfStockCount: summary.outOfStockCount,
    },
    usageAlerts,
    stockAlerts,
    todayShifts: input.todayShifts ?? [],
  }
}
