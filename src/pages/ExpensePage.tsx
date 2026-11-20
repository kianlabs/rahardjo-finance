import { useEffect, useState } from 'react'

import { DataTable } from '@/components/data-table/DataTable'
import { ExpenseCategoryCard } from '@/components/finance/ExpenseCategoryCard'
import { ExpenseCategoryManager } from '@/components/finance/ExpenseCategoryManager'
import { expenseColumns } from '@/components/finance/expenseColumns'
import { ExpenseForm } from '@/components/finance/ExpenseForm'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { listExpenseCategories, listExpenses, type ExpenseCategoryRow, type ExpenseRow } from '@/lib/finance/api'
import { financeListEmpty } from '@/lib/finance/gaps'
import { currentYearMonth } from '@/lib/finance/presentation'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'

export function ExpensePage() {
  const [categories, setCategories] = useState<ExpenseCategoryRow[]>([])
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const invalidateFinance = useInvalidateFinance()

  const activeCategories = categories.filter((category) => category.isActive)
  const yearMonth = currentYearMonth()

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      const [categoryResult, expenseResult] = await Promise.all([listExpenseCategories(), listExpenses()])
      if (cancelled) return
      setCategories(categoryResult.data ?? [])
      setExpenses(expenseResult.data ?? [])
      setError(categoryResult.error || expenseResult.error)
      setIsLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function reload() {
    setReloadKey((value) => value + 1)
  }

  function handleChanged() {
    reload()
    invalidateFinance()
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid gap-4 md:gap-6 lg:grid-cols-5">
        <ExpenseForm className="lg:col-span-3" categories={activeCategories} onSaved={handleChanged} />
        <ExpenseCategoryCard className="lg:col-span-2" yearMonth={yearMonth} monthLabel={formatMonthIndonesian(yearMonth)} />
      </div>

      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Daftar pengeluaran</CardTitle>
            <CardDescription>Semua pengeluaran lain yang sudah disimpan.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <DataTable
                columns={expenseColumns}
                data={expenses}
                searchPlaceholder="Cari kategori atau referensi…"
                initialSorting={[{ id: 'expenseDate', desc: true }]}
                emptyTitle={financeListEmpty.expenses.title}
                emptyDescription={financeListEmpty.expenses.detail}
              />
            )}
          </CardContent>
        </Card>
        <ExpenseCategoryManager
          className="lg:col-span-2"
          categories={categories}
          isLoading={isLoading}
          onChanged={handleChanged}
        />
      </div>
    </div>
  )
}
