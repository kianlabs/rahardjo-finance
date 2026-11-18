import { BudgetVsActualChart } from '@/components/charts/BudgetVsActualChart'
import { ChartCard } from '@/components/charts/ChartCard'
import { formatRupiah } from '@/lib/finance/money'
import { useBudgetLinesQuery } from '@/queries/finance'

interface BudgetVsActualCardProps {
  yearMonth: string
  monthLabel: string
  className?: string
}

export function BudgetVsActualCard({ yearMonth, monthLabel, className }: BudgetVsActualCardProps) {
  const { data, isLoading, isError } = useBudgetLinesQuery(yearMonth)
  const lines = data ?? []
  const planned = lines.reduce((sum, line) => sum + line.plannedAmount, 0)
  const actual = lines.reduce((sum, line) => sum + line.actualAmount, 0)

  return (
    <ChartCard
      className={className}
      title="Budget vs realisasi"
      description={monthLabel}
      isLoading={isLoading}
      isEmpty={isError || lines.length === 0}
      emptyTitle={isError ? 'Budget gagal dimuat' : 'Belum ada budget bulan ini'}
      emptyDescription="Budget adalah rencana, bukan pengeluaran aktual."
      footer={
        lines.length > 0 &&
        `Realisasi ${formatRupiah(actual)} dari rencana ${formatRupiah(planned)} · sisa ${formatRupiah(planned - actual)}`
      }
    >
      <BudgetVsActualChart lines={lines} />
    </ChartCard>
  )
}
