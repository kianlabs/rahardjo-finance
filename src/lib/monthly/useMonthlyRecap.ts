import { useState, useEffect, useCallback } from 'react'
import type { MonthlyDailyMatrix, MonthlyItemUsage, MonthlySummary } from './types'
import { getMonthDateRange } from './dateUtils'
import { aggregateMonthlyUsage, calcMonthlySummary } from './aggregate'
import { aggregateMonthlyDailyMatrix, getDaysInYearMonth } from './dailyMatrix'
import { fetchMonthlyItemsWithMeta, fetchMonthlyShiftLines } from '../data/monthlyRecap'

const initialSummary: MonthlySummary = {
  overLimitCount: 0,
  warningCount: 0,
  noLimitCount: 0,
  safeCount: 0,
  totalActiveItems: 0,
}

export function useMonthlyRecap(yearMonth: string) {
  const [items, setItems] = useState<MonthlyItemUsage[]>([])
  const [dailyMatrix, setDailyMatrix] = useState<MonthlyDailyMatrix>(() => ({
    yearMonth,
    daysInMonth: getDaysInYearMonth(yearMonth),
    rows: [],
  }))
  const [summary, setSummary] = useState<MonthlySummary>(initialSummary)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshIndex, setRefreshIndex] = useState(0)

  const reload = useCallback(() => {
    setRefreshIndex((prev) => prev + 1)
  }, [])

  useEffect(() => {
    let isCancelled = false

    async function loadData() {
      setIsLoading(true)
      setError(null)

      const range = getMonthDateRange(yearMonth)
      const [itemsRes, linesRes] = await Promise.all([
        fetchMonthlyItemsWithMeta(),
        fetchMonthlyShiftLines(range.startDate, range.endDateExclusive),
      ])

      if (isCancelled) return

      if (itemsRes.error || !itemsRes.data) {
        setError(itemsRes.error || 'Gagal memuat bahan baku')
        setIsLoading(false)
        return
      }

      if (linesRes.error || !linesRes.data) {
        setError(linesRes.error || 'Gagal memuat rekap shift')
        setIsLoading(false)
        return
      }

      const aggregated = aggregateMonthlyUsage(itemsRes.data, linesRes.data)
      setItems(aggregated)
      setDailyMatrix(aggregateMonthlyDailyMatrix(itemsRes.data, linesRes.data, yearMonth))
      setSummary(calcMonthlySummary(aggregated))
      setIsLoading(false)
    }

    void loadData()

    return () => {
      isCancelled = true
    }
  }, [yearMonth, refreshIndex])

  return { items, dailyMatrix, summary, isLoading, error, reload }
}
