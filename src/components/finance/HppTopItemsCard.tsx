import { ChartCard } from '@/components/charts/ChartCard'
import { HorizontalBarChart, type BarDatum } from '@/components/charts/HorizontalBarChart'
import type { PnlView } from '@/lib/finance/calc'

const TOP_COUNT = 8

function topItems(pnl: PnlView): BarDatum[] {
  return pnl.items
    .filter((item) => item.actualHpp !== null && item.actualHpp > 0)
    .sort((a, b) => (b.actualHpp ?? 0) - (a.actualHpp ?? 0))
    .slice(0, TOP_COUNT)
    .map((item) => ({ key: item.itemId, label: item.itemName, value: item.actualHpp ?? 0, color: 'var(--chart-1)' }))
}

interface HppTopItemsCardProps {
  pnl: PnlView | undefined
  monthLabel: string
  isLoading?: boolean
  className?: string
}

export function HppTopItemsCard({ pnl, monthLabel, isLoading, className }: HppTopItemsCardProps) {
  const data = pnl ? topItems(pnl) : []
  return (
    <ChartCard
      className={className}
      title="Item dengan HPP terbesar"
      description={monthLabel}
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="Belum ada HPP per item"
      emptyDescription="Butuh konsumsi posted dan biaya perolehan bahan."
      footer={
        pnl?.hppStatus === 'missing_cost'
          ? 'Item tanpa biaya perolehan tidak tampil di grafik.'
          : `Maksimal ${TOP_COUNT} item teratas.`
      }
    >
      <HorizontalBarChart data={data} />
    </ChartCard>
  )
}
