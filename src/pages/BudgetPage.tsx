import { useState } from 'react'
import { BudgetLinesCard } from '@/components/finance/BudgetLinesCard'
import { BudgetPlanForm } from '@/components/finance/BudgetPlanForm'
import { BudgetVsActualCard } from '@/components/finance/BudgetVsActualCard'
import { fieldInputClass } from '@/components/finance/formParts'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorState } from '@/components/ui/states'
import { currentYearMonth } from '@/lib/finance/presentation'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useBudgetLinesQuery, useExpenseCategoriesQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

export function BudgetPage() {
  const [yearMonth, setYearMonth] = useState(currentYearMonth)
  const categoriesQuery = useExpenseCategoriesQuery()
  const linesQuery = useBudgetLinesQuery(yearMonth)
  const invalidateFinance = useInvalidateFinance()
  const activeCategories = (categoriesQuery.data ?? []).filter((category) => category.isActive)
  const lines = linesQuery.data ?? []
  const isLoading = categoriesQuery.isPending || linesQuery.isPending
  const failure = categoriesQuery.error ?? linesQuery.error
  const error = failure ? errorMessage(failure) : null
  const monthLabel = formatMonthIndonesian(yearMonth)

  function retry() {
    void categoriesQuery.refetch()
    void linesQuery.refetch()
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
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

      {error && <ErrorState message={error} onRetry={retry} />}

      <div className="grid gap-4 md:gap-6 lg:grid-cols-5">
        <BudgetVsActualCard className="lg:col-span-3" yearMonth={yearMonth} monthLabel={monthLabel} />
        <BudgetPlanForm
          className="lg:col-span-2"
          yearMonth={yearMonth}
          monthLabel={monthLabel}
          categories={activeCategories}
          isLoading={isLoading}
          onSaved={invalidateFinance}
        />
      </div>

      <BudgetLinesCard lines={lines} monthLabel={monthLabel} isLoading={isLoading} onChanged={invalidateFinance} />
    </div>
  )
}
