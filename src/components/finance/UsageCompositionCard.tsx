import { ChartCard } from '@/components/charts/ChartCard'
import { DonutChart, type DonutSlice } from '@/components/charts/DonutChart'
import { formatPercent } from '@/components/charts/format'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatQuantity } from '@/lib/finance/money'
import type { MonthlyItemUsage } from '@/lib/monthly/types'
import type { PageId } from '@/types/navigation'
import { MoneyOrPending } from './formParts'
import { buildUsageComposition } from './usageComposition'

const COLORS = { sold: 'var(--chart-1)', calibration: 'var(--warning)', waste: 'var(--danger)' } as const

interface UsageCompositionCardProps {
  items: MonthlyItemUsage[]
  actualHpp: number | null
  monthLabel: string
  isLoading?: boolean
  onNavigate?: (page: PageId) => void
  className?: string
}

export function UsageCompositionCard({ items, actualHpp, monthLabel, isLoading, onNavigate, className }: UsageCompositionCardProps) {
  const { total, shares } = buildUsageComposition(items, actualHpp)
  const slices: DonutSlice[] = shares.map((share) => ({
    key: share.key,
    label: share.label,
    value: share.qty,
    color: COLORS[share.key],
  }))
  const isEmpty = total === 0
  return (
    <ChartCard
      className={className}
      title="Komposisi pemakaian bahan"
      description={`Jumlah pemakaian ${monthLabel}`}
      isLoading={isLoading}
      isEmpty={isEmpty}
      emptyTitle="Belum ada pemakaian bahan bulan ini"
      emptyDescription="Data terisi dari laporan shift."
      action={
        isEmpty &&
        !isLoading && (
          <Button type="button" variant="outline" size="sm" onClick={() => onNavigate?.('shift')}>
            Buka laporan shift
          </Button>
        )
      }
      footer="Ketiganya mengurangi stok meja bar dan masuk komponen HPP. Hanya porsi terjual yang menghasilkan omzet."
    >
      <div className="grid gap-4">
        <DonutChart
          slices={slices}
          centerValue={formatPercent(shares[0].pct)}
          centerLabel="terjual"
          formatValue={formatQuantity}
        />
        <Separator />
        <div className="grid gap-2 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Porsi HPP aktual (menurut proporsi jumlah)</p>
          {shares.map((share) => (
            <div key={share.key} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: COLORS[share.key] }} />
              <span>
                {share.label} <span className="text-muted-foreground num">({formatPercent(share.pct, 1)})</span>
              </span>
              <span className="ml-auto font-medium num">
                <MoneyOrPending value={share.cost} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </ChartCard>
  )
}
