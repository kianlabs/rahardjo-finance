import { ChartCard } from '@/components/charts/ChartCard'
import { DonutChart, type DonutSlice } from '@/components/charts/DonutChart'
import { formatRupiahCompact } from '@/components/charts/format'
import type { ExpenseRow } from '@/lib/finance/api'
import { formatRupiah } from '@/lib/finance/money'
import { useExpensesQuery } from '@/queries/finance'

const PALETTE = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']
const MAX_SLICES = 5

function groupExpensesByCategory(expenses: ExpenseRow[], yearMonth: string): DonutSlice[] {
  const totals = new Map<string, { label: string; value: number }>()
  for (const expense of expenses) {
    if (!expense.expenseDate.startsWith(yearMonth)) continue
    const current = totals.get(expense.categoryId) ?? { label: expense.categoryName, value: 0 }
    current.value += expense.amount
    totals.set(expense.categoryId, current)
  }
  const sorted = [...totals.entries()].sort((a, b) => b[1].value - a[1].value)
  const head = sorted.slice(0, MAX_SLICES - 1)
  const rest = sorted.slice(MAX_SLICES - 1)
  const slices = head.map(([key, { label, value }], index) => ({ key, label, value, color: PALETTE[index] }))
  if (rest.length > 0) {
    const value = rest.reduce((sum, [, entry]) => sum + entry.value, 0)
    slices.push({ key: 'other', label: 'Lainnya', value, color: PALETTE[MAX_SLICES - 1] })
  }
  return slices
}

interface ExpenseCategoryCardProps {
  yearMonth: string
  monthLabel: string
  className?: string
}

export function ExpenseCategoryCard({ yearMonth, monthLabel, className }: ExpenseCategoryCardProps) {
  const { data, isLoading, isError } = useExpensesQuery()
  const slices = data ? groupExpensesByCategory(data, yearMonth) : []
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)

  return (
    <ChartCard
      className={className}
      title="Pengeluaran per kategori"
      description={monthLabel}
      isLoading={isLoading}
      isEmpty={isError || slices.length === 0}
      emptyTitle={isError ? 'Pengeluaran gagal dimuat' : 'Belum ada pengeluaran bulan ini'}
    >
      <DonutChart
        slices={slices}
        centerValue={formatRupiahCompact(total)}
        centerLabel="total"
        formatValue={formatRupiah}
      />
    </ChartCard>
  )
}
