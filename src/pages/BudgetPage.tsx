import { useEffect, useState } from 'react'

import { BudgetLinesCard } from '@/components/finance/BudgetLinesCard'
import { BudgetPlanForm } from '@/components/finance/BudgetPlanForm'
import { BudgetVsActualCard } from '@/components/finance/BudgetVsActualCard'
import { fieldInputClass } from '@/components/finance/formParts'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorState } from '@/components/ui/states'
import {
  listBudgetLines,
  listExpenseCategories,
  type BudgetLineRow,
  type ExpenseCategoryRow,
} from '@/lib/finance/api'
import { currentYearMonth } from '@/lib/finance/presentation'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'

export function BudgetPage() {
  const [yearMonth, setYearMonth] = useState(currentYearMonth)
  const [categories, setCategories] = useState<ExpenseCategoryRow[]>([])
  const [lines, setLines] = useState<BudgetLineRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const invalidateFinance = useInvalidateFinance()

  const activeCategories = categories.filter((category) => category.isActive)
  const monthLabel = formatMonthIndonesian(yearMonth)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      const [categoryResult, lineResult] = await Promise.all([listExpenseCategories(), listBudgetLines(yearMonth)])
      if (cancelled) return
      setCategories(categoryResult.data ?? [])
      setLines(lineResult.data ?? [])
      setError(categoryResult.error || lineResult.error)
      setIsLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [yearMonth, reloadKey])

  function handleSaved() {
    setReloadKey((value) => value + 1)
    invalidateFinance()
  }

  return (
    <div className="grid gap-4 md:gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <Label htmlFor="budget-month">Bulan anggaran</Label>
        <Input
          id="budget-month"
          type="month"
          value={yearMonth}
          onChange={(e) => e.target.value && setYearMonth(e.target.value)}
          className={`sm:w-48 ${fieldInputClass}`}
        />
      </div>

      {error && <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />}

      <div className="grid gap-4 md:gap-6 lg:grid-cols-5">
        <BudgetVsActualCard className="lg:col-span-3" yearMonth={yearMonth} monthLabel={monthLabel} />
        <BudgetPlanForm
          className="lg:col-span-2"
          yearMonth={yearMonth}
          monthLabel={monthLabel}
          categories={activeCategories}
          isLoading={isLoading}
          onSaved={handleSaved}
        />
      </div>

      <BudgetLinesCard lines={lines} monthLabel={monthLabel} isLoading={isLoading} />
    </div>
  )
}
