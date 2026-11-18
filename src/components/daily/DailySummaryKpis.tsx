import { ArrowLeftRight, Banknote, Coffee, Gauge, Trash2 } from 'lucide-react'
import { KpiCard } from '@/components/common/KpiCard'
import { cn } from '@/lib/utils'
import { formatRupiah, type DailyRevenueSummary } from '@/lib/daily/revenue'
import type { DailyUsageTotals } from './dailyTotals'

interface DailySummaryKpisProps {
  totals: DailyUsageTotals
  showRevenue: boolean
  revenue: DailyRevenueSummary | null
}

const qty = (value: number) => value.toLocaleString('id-ID')

function revenueHint(revenue: DailyRevenueSummary | null): string {
  const amountOf = (code: string) => revenue?.shifts.find((s) => s.shiftCode === code)?.amount
  const s1 = amountOf('SHIFT_1')
  const s2 = amountOf('SHIFT_2')
  return `Shift 1: ${s1 ? formatRupiah(s1) : '0'} · Shift 2: ${s2 ? formatRupiah(s2) : '0'}`
}

export function DailySummaryKpis({ totals, showRevenue, revenue }: DailySummaryKpisProps) {
  const { mismatchCount } = totals

  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', showRevenue ? 'lg:grid-cols-3 xl:grid-cols-5' : 'xl:grid-cols-4')}>
      {showRevenue && (
        <KpiCard
          label="Total omzet harian"
          value={revenue ? formatRupiah(revenue.totalFinal) : '—'}
          icon={Banknote}
          hint={revenueHint(revenue)}
        />
      )}
      <KpiCard label="Total terjual" value={qty(totals.sold)} icon={Coffee} hint="Bahan baku untuk menu terjual" />
      <KpiCard
        label="Total kalibrasi"
        value={qty(totals.calibration)}
        icon={Gauge}
        hint="Dial-in grinder & mesin kopi"
      />
      <KpiCard
        label="Total rusak"
        value={qty(totals.waste)}
        icon={Trash2}
        tone={totals.waste > 0 ? 'warn' : 'neutral'}
        hint="Tumpah, basi & kedaluwarsa"
      />
      <KpiCard
        label="Serah terima"
        value={mismatchCount > 0 ? `${mismatchCount} selisih` : 'Sinkron'}
        icon={ArrowLeftRight}
        tone={mismatchCount > 0 ? 'bad' : 'good'}
        hint={mismatchCount > 0 ? 'Closing Shift 1 ≠ Opening Shift 2' : 'Closing Shift 1 = Opening Shift 2'}
      />
    </div>
  )
}
