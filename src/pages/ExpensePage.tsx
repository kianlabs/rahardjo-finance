import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

import { DataTable } from '@/components/data-table/DataTable'
import { ExpenseCategoryCard } from '@/components/finance/ExpenseCategoryCard'
import { ExpenseCategoryManager } from '@/components/finance/ExpenseCategoryManager'
import { expenseColumns } from '@/components/finance/expenseColumns'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { listExpenseCategories, listExpenses, type ExpenseCategoryRow, type ExpenseRow } from '@/lib/finance/api'
import { financeListEmpty } from '@/lib/finance/gaps'
import { currentYearMonth } from '@/lib/finance/presentation'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import type { PageId } from '@/types/navigation'

interface ExpensePageProps {
  onNavigate?: (page: PageId) => void
}

export function ExpensePage({ onNavigate }: ExpensePageProps) {
  const [categories, setCategories] = useState<ExpenseCategoryRow[]>([])
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [yearMonth, setYearMonth] = useState(currentYearMonth)
  const invalidateFinance = useInvalidateFinance()

  const monthLabel = formatMonthIndonesian(yearMonth)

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

  const monthExpenses = useMemo(
    () => expenses.filter((expense) => expense.expenseDate.startsWith(yearMonth)),
    [expenses, yearMonth],
  )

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
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Pengeluaran Tidak Langsung (Otomatis)</CardTitle>
            <CardDescription>
              Read-only — angka pengeluaran bulanan otomatis diturunkan dari input harian di Rekapan Keuangan.
              Input manual dinonaktifkan agar seluruh laporan selalu sinkron.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Label htmlFor="expense-month-filter">Periode</Label>
              <Input
                id="expense-month-filter"
                type="month"
                value={yearMonth}
                onChange={(e) => e.target.value && setYearMonth(e.target.value)}
                className="h-9 w-44 text-sm"
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Kategori yang disinkronkan otomatis per bulan meliputi Operasional, Listrik/Air,
              Wifi (My Republik), Pajak, Iuran, Gaji, dan Sewa Tempat. Kategori dengan total Rp 0
              tidak dibuatkan baris pengeluaran.
            </p>
            {monthExpenses.length === 0 && !isLoading && (
              <p className="text-sm text-muted-foreground">
                Belum ada pengeluaran untuk {monthLabel}. Input pengeluaran harian melalui menu
                Rekapan Keuangan agar rincian bulan ini terisi otomatis.
              </p>
            )}
            {onNavigate && (
              <div>
                <Button type="button" variant="outline" onClick={() => onNavigate('financialRecap')}>
                  Input di Rekapan Keuangan
                  <ArrowUpRight />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
        <ExpenseCategoryCard className="lg:col-span-2" yearMonth={yearMonth} monthLabel={monthLabel} />
      </div>

      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Daftar pengeluaran ({monthLabel})</CardTitle>
            <CardDescription>
              Rincian pengeluaran bulanan turunan otomatis dari Rekapan Keuangan (read-only).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <DataTable
                columns={expenseColumns}
                data={monthExpenses}
                searchPlaceholder="Cari kategori atau referensi…"
                initialSorting={[{ id: 'amount', desc: true }]}
                emptyTitle={`Belum ada pengeluaran untuk ${monthLabel}`}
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
