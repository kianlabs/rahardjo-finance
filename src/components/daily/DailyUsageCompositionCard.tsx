import { ChartCard } from '@/components/charts/ChartCard'
import { DonutChart, type DonutSlice } from '@/components/charts/DonutChart'
import type { DailyUsageTotals } from './dailyTotals'

interface DailyUsageCompositionCardProps {
  totals: DailyUsageTotals
  className?: string
}

const qty = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 })

export function DailyUsageCompositionCard({ totals, className }: DailyUsageCompositionCardProps) {
  const slices: DonutSlice[] = [
    { key: 'sold', label: 'Terjual', value: totals.sold, color: 'var(--chart-1)' },
    { key: 'calibration', label: 'Kalibrasi', value: totals.calibration, color: 'var(--chart-2)' },
    { key: 'waste', label: 'Rusak', value: totals.waste, color: 'var(--danger)' },
  ]
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)

  return (
    <ChartCard
      className={className}
      title="Komposisi pemakaian"
      description="Gabungan semua bahan, lintas satuan"
      isEmpty={total === 0}
      emptyTitle="Belum ada pemakaian"
      emptyDescription="Belum ada shift final dengan pemakaian bahan."
    >
      <DonutChart slices={slices} centerValue={qty(total)} centerLabel="total" formatValue={qty} />
    </ChartCard>
  )
}
