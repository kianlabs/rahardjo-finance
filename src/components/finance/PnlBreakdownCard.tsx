import { ChartCard } from '@/components/charts/ChartCard'
import { HorizontalBarChart, type BarDatum } from '@/components/charts/HorizontalBarChart'
import type { PnlView } from '@/lib/finance/calc'
import { netProfit } from './pnlStatement'

function buildBreakdown(pnl: PnlView): BarDatum[] {
  const net = netProfit(pnl.profitAfterIncentiveAndTax, pnl.otherExpenses)
  const rows: (BarDatum | null)[] = [
    { key: 'revenue', label: 'Omzet shift', value: pnl.recordedRevenue, color: 'var(--chart-1)' },
    pnl.actualHpp === null ? null : { key: 'hpp', label: 'HPP aktual', value: pnl.actualHpp, color: 'var(--chart-4)' },
    pnl.grossProfit === null ? null : { key: 'gross', label: 'Laba kotor', value: pnl.grossProfit, color: 'var(--chart-2)' },
    { key: 'expenses', label: 'Biaya operasional', value: pnl.otherExpenses, color: 'var(--chart-5)' },
    pnl.incentive === null ? null : { key: 'incentive', label: 'Insentif', value: pnl.incentive, color: 'var(--chart-3)' },
    pnl.tax === null ? null : { key: 'tax', label: 'Pajak', value: pnl.tax, color: 'var(--chart-3)' },
    net === null
      ? null
      : { key: 'net', label: 'Laba bersih', value: net, color: net < 0 ? 'var(--danger)' : 'var(--success)' },
  ]
  return rows.filter((row): row is BarDatum => row !== null)
}

interface PnlBreakdownCardProps {
  pnl: PnlView | undefined
  monthLabel: string
  isLoading?: boolean
  className?: string
}

export function PnlBreakdownCard({ pnl, monthLabel, isLoading, className }: PnlBreakdownCardProps) {
  const data = pnl ? buildBreakdown(pnl) : []

  return (
    <ChartCard
      className={className}
      title="Rincian laba rugi"
      description={monthLabel}
      isLoading={isLoading}
      isEmpty={!pnl || data.every((d) => d.value === 0)}
      emptyTitle="Belum ada angka bulan ini"
      footer={
        pnl?.grossProfit === null
          ? 'Laba kotor dan laba bersih belum tampil karena HPP aktual belum lengkap.'
          : 'Laba bersih = laba kotor − biaya operasional − insentif − pajak.'
      }
    >
      <HorizontalBarChart data={data} />
    </ChartCard>
  )
}
