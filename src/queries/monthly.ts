import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchMonthlyItemsWithMeta, fetchMonthlyShiftLines } from '@/lib/data/monthlyRecap'
import { aggregateMonthlyUsage, calcMonthlySummary } from '@/lib/monthly/aggregate'
import { aggregateMonthlyDailyMatrix, getDaysInYearMonth } from '@/lib/monthly/dailyMatrix'
import { getMonthDateRange } from '@/lib/monthly/dateUtils'
import type { MonthlyDailyMatrix, MonthlyItemUsage, MonthlySummary } from '@/lib/monthly/types'
import { errorMessage } from './unwrap'

export interface MonthlyRecapData {
  items: MonthlyItemUsage[]
  dailyMatrix: MonthlyDailyMatrix
  summary: MonthlySummary
}

const EMPTY_ITEMS: MonthlyItemUsage[] = []

const INITIAL_SUMMARY: MonthlySummary = {
  overLimitCount: 0,
  warningCount: 0,
  noLimitCount: 0,
  safeCount: 0,
  totalActiveItems: 0,
}

export const monthlyKeys = {
  all: ['monthly'] as const,
  recap: (yearMonth: string) => ['monthly', 'recap', yearMonth] as const,
}

async function loadMonthlyRecap(yearMonth: string): Promise<MonthlyRecapData> {
  const range = getMonthDateRange(yearMonth)
  const [itemsRes, linesRes] = await Promise.all([
    fetchMonthlyItemsWithMeta(),
    fetchMonthlyShiftLines(range.startDate, range.endDateExclusive),
  ])

  if (itemsRes.error || !itemsRes.data) {
    throw new Error(itemsRes.error || 'Gagal memuat bahan baku')
  }

  if (linesRes.error || !linesRes.data) {
    throw new Error(linesRes.error || 'Gagal memuat rekap shift')
  }

  const items = aggregateMonthlyUsage(itemsRes.data, linesRes.data)
  const dailyMatrix = aggregateMonthlyDailyMatrix(itemsRes.data, linesRes.data, yearMonth)
  const summary = calcMonthlySummary(items)

  return { items, dailyMatrix, summary }
}

export function useMonthlyRecapQuery(yearMonth: string) {
  return useQuery({
    queryKey: monthlyKeys.recap(yearMonth),
    queryFn: () => loadMonthlyRecap(yearMonth),
  })
}

export function useMonthlyRecap(yearMonth: string) {
  const queryClient = useQueryClient()
  const query = useMonthlyRecapQuery(yearMonth)

  const dailyMatrix = useMemo<MonthlyDailyMatrix>(
    () =>
      query.data?.dailyMatrix ?? {
        yearMonth,
        daysInMonth: getDaysInYearMonth(yearMonth),
        rows: [],
      },
    [query.data, yearMonth],
  )

  const reload = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: monthlyKeys.all })
  }, [queryClient])

  return {
    items: query.data?.items ?? EMPTY_ITEMS,
    dailyMatrix,
    summary: query.data?.summary ?? INITIAL_SUMMARY,
    isLoading: query.isPending,
    error: query.error ? errorMessage(query.error) : null,
    reload,
  }
}
