import { ChartCard } from '@/components/charts/ChartCard'
import { formatPercent } from '@/components/charts/format'
import { HorizontalBarChart } from '@/components/charts/HorizontalBarChart'
import { FormulaTooltip } from '@/components/common/FormulaTooltip'
import { Badge } from '@/components/ui/badge'
import type { PnlView } from '@/lib/finance/calc'

interface HppComparisonCardProps {
  pnl: PnlView | undefined
  monthLabel: string
  isLoading?: boolean
  className?: string
}

const HPP_EMPTY_REASON: Record<PnlView['hppStatus'], string> = {
  empty: 'Belum ada konsumsi posted bulan ini.',
  missing_cost:
    'Ada konsumsi tanpa biaya perolehan dari Penerimaan Barang berstatus POSTED maupun Belanja Bulanan.',
  ready: '',
}

export function HppComparisonCard({ pnl, monthLabel, isLoading, className }: HppComparisonCardProps) {
  const actual = pnl?.actualHpp ?? null
  const ratio = actual !== null && pnl && pnl.recordedRevenue > 0 ? (actual / pnl.recordedRevenue) * 100 : null
  const overScenario = actual !== null && pnl ? actual > pnl.comparison40 : false

  return (
    <ChartCard
      className={className}
      title="HPP aktual vs skenario 40%"
      description={monthLabel}
      isLoading={isLoading}
      isEmpty={!pnl || actual === null}
      emptyTitle="HPP aktual belum bisa dihitung"
      emptyDescription={pnl ? HPP_EMPTY_REASON[pnl.hppStatus] : undefined}
      action={
        <div className="flex items-center gap-1.5">
          {ratio !== null && (
            <Badge variant={overScenario ? 'bad' : 'good'}>{formatPercent(ratio, 1)} dari omzet</Badge>
          )}
          <FormulaTooltip
            title="HPP Aktual (WAC) vs Pembanding 40%"
            formula="HPP Aktual = Σ (Konsumsi × WAC) · Pembanding = 40% × Pendapatan Kotor"
            description="Membandingkan biaya bahan aktual (Weighted Average Cost) terhadap acuan 40% omzet."
          />
        </div>
      }
      footer="Skenario 40% hanya pembanding, bukan HPP aktual. HPP aktual memakai weighted average."
    >
      {pnl && actual !== null && (
        <HorizontalBarChart
          data={[
            { key: 'actual', label: 'HPP aktual', value: actual, color: overScenario ? 'var(--danger)' : 'var(--chart-1)' },
            { key: 'scenario', label: 'Skenario 40%', value: pnl.comparison40, color: 'var(--chart-5)' },
          ]}
        />
      )}
    </ChartCard>
  )
}
