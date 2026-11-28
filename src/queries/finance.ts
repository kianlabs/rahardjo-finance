import { useQueries, useQuery } from '@tanstack/react-query'

import {
  EMPTY_HPP_ERROR,
  listBudgetLines,
  listExpenseCategories,
  listExpenses,
  listPurchaseOptions,
  listPurchases,
  loadMonthClose,
} from '@/lib/finance/api'
import { listDailyFinancialRecaps } from '@/lib/finance/financialRecap'
import { listMonthlyPurchaseItems, listMonthlyPurchases } from '@/lib/finance/monthlyPurchase'
import { listMonthlyRevenues } from '@/lib/finance/revenue'
import { listWarehouseStocks } from '@/lib/warehouse/warehouseStock'
import { getPreviousYearMonth } from '@/lib/monthly/dateUtils'
import { unwrap } from './unwrap'

export const financeKeys = {
  all: ['finance'] as const,
  monthClose: (yearMonth: string) => ['finance', 'month-close', yearMonth] as const,
  expenses: () => ['finance', 'expenses'] as const,
  revenues: () => ['finance', 'revenues'] as const,
  financialRecaps: () => ['finance', 'financial-recaps'] as const,
  monthlyPurchases: (yearMonth: string) => ['finance', 'monthly-purchases', yearMonth] as const,
  monthlyPurchaseItems: () => ['finance', 'monthly-purchase-items'] as const,
  warehouseStocks: (yearMonth: string) => ['finance', 'warehouse-stocks', yearMonth] as const,
  categories: () => ['finance', 'categories'] as const,
  budget: (yearMonth: string) => ['finance', 'budget', yearMonth] as const,
  purchases: () => ['finance', 'purchases'] as const,
  purchaseOptions: () => ['finance', 'purchase-options'] as const,
}

/** Months without data fail the same way every time, so only transient errors are retried once. */
function retryMonthClose(failureCount: number, error: Error): boolean {
  return failureCount < 1 && error.message !== EMPTY_HPP_ERROR
}

export function useMonthCloseQuery(yearMonth: string) {
  return useQuery({
    queryKey: financeKeys.monthClose(yearMonth),
    queryFn: () => unwrap(loadMonthClose(yearMonth), 'Gagal memuat laba rugi'),
    retry: retryMonthClose,
  })
}

/** Returns the last `count` months ending at `yearMonth`, oldest first. */
export function trailingMonths(yearMonth: string, count: number): string[] {
  const months = [yearMonth]
  while (months.length < count) {
    months.unshift(getPreviousYearMonth(months[0]))
  }
  return months
}

export interface MonthTrendPoint {
  yearMonth: string
  revenue: number
  actualHpp: number | null
  grossProfit: number | null
  expenses: number
  comparison40: number
}

export function useMonthCloseTrend(yearMonth: string, count = 6) {
  const months = trailingMonths(yearMonth, count)
  return useQueries({
    queries: months.map((month) => ({
      queryKey: financeKeys.monthClose(month),
      queryFn: () => unwrap(loadMonthClose(month), 'Gagal memuat laba rugi'),
      retry: retryMonthClose,
    })),
    combine: (results) => {
      const points: MonthTrendPoint[] = []
      results.forEach((result, index) => {
        const pnl = result.data?.pnl
        if (!pnl) return
        points.push({
          yearMonth: months[index],
          revenue: pnl.recordedRevenue,
          actualHpp: pnl.actualHpp,
          grossProfit: pnl.grossProfit,
          expenses: pnl.otherExpenses,
          comparison40: pnl.comparison40,
        })
      })
      return {
        points,
        isLoading: results.some((r) => r.isLoading),
        failedCount: results.filter((r) => r.isError).length,
        refetch: () => results.forEach((r) => void r.refetch()),
      }
    },
  })
}

export function useExpensesQuery() {
  return useQuery({
    queryKey: financeKeys.expenses(),
    queryFn: () => unwrap(listExpenses(), 'Gagal memuat pengeluaran'),
  })
}

export function useBudgetLinesQuery(yearMonth: string) {
  return useQuery({
    queryKey: financeKeys.budget(yearMonth),
    queryFn: () => unwrap(listBudgetLines(yearMonth), 'Gagal memuat budget'),
  })
}

export function useExpenseCategoriesQuery() {
  return useQuery({
    queryKey: financeKeys.categories(),
    queryFn: () => unwrap(listExpenseCategories(), 'Gagal memuat kategori'),
  })
}

export function useMonthlyRevenuesQuery() {
  return useQuery({
    queryKey: financeKeys.revenues(),
    queryFn: () => unwrap(listMonthlyRevenues(), 'Gagal memuat pendapatan bulanan'),
  })
}

export function useDailyFinancialRecapsQuery() {
  return useQuery({
    queryKey: financeKeys.financialRecaps(),
    queryFn: () => unwrap(listDailyFinancialRecaps(), 'Gagal memuat rekapan keuangan'),
  })
}

export function useMonthlyPurchasesQuery(yearMonth: string) {
  return useQuery({
    queryKey: financeKeys.monthlyPurchases(yearMonth),
    queryFn: () => unwrap(listMonthlyPurchases(yearMonth), 'Gagal memuat belanja bulanan'),
  })
}

export function useMonthlyPurchaseItemsQuery() {
  return useQuery({
    queryKey: financeKeys.monthlyPurchaseItems(),
    queryFn: () => unwrap(listMonthlyPurchaseItems(), 'Gagal memuat item Master Data'),
  })
}

export function useWarehouseStocksQuery(yearMonth: string) {
  return useQuery({
    queryKey: financeKeys.warehouseStocks(yearMonth),
    queryFn: () => unwrap(listWarehouseStocks(yearMonth), 'Gagal memuat data stok gudang'),
  })
}

export function usePurchasesQuery() {
  return useQuery({
    queryKey: financeKeys.purchases(),
    queryFn: () => unwrap(listPurchases(), 'Gagal memuat pembelian'),
  })
}

export function usePurchaseOptionsQuery() {
  return useQuery({
    queryKey: financeKeys.purchaseOptions(),
    queryFn: () => unwrap(listPurchaseOptions(), 'Gagal memuat opsi pembelian'),
  })
}
