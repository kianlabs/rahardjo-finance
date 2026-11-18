import { Banknote, Percent, PiggyBank, TrendingUp } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import type { PnlView } from '@/lib/finance/calc'
import { MoneyOrPending } from './formParts'
import { netProfit } from './pnlStatement'

const INCOMPLETE_HINT = 'HPP aktual belum lengkap'

function ratioHint(value: number | null, revenue: number, suffix: string) {
  if (value === null) return INCOMPLETE_HINT
  if (revenue <= 0) return suffix
  const pct = ((value / revenue) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })
  return `${pct}% dari omzet · ${suffix}`
}

export function PnlKpiRow({ pnl }: { pnl: PnlView }) {
  const revenue = pnl.recordedRevenue
  const gross = pnl.grossProfit
  const net = netProfit(pnl.profitAfterIncentiveAndTax, pnl.otherExpenses)
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Omzet shift tercatat" value={<Money value={revenue} />} icon={Banknote} hint="Dari laporan shift bulan ini" />
      <KpiCard
        label="HPP aktual"
        value={<MoneyOrPending value={pnl.actualHpp} />}
        icon={Percent}
        tone={pnl.actualHpp === null ? 'warn' : pnl.actualHpp > pnl.comparison40 ? 'bad' : 'good'}
        hint={ratioHint(pnl.actualHpp, revenue, 'weighted average')}
      />
      <KpiCard
        label="Laba kotor"
        value={<MoneyOrPending value={gross} />}
        icon={TrendingUp}
        tone={gross === null ? 'neutral' : gross < 0 ? 'bad' : 'good'}
        hint={ratioHint(gross, revenue, 'omzet − HPP aktual')}
      />
      <KpiCard
        label="Laba bersih"
        value={<MoneyOrPending value={net} />}
        icon={PiggyBank}
        tone={net === null ? 'neutral' : net < 0 ? 'bad' : 'good'}
        hint={
          gross === null
            ? INCOMPLETE_HINT
            : net === null
              ? 'Tarif insentif atau pajak belum diatur'
              : ratioHint(net, revenue, 'setelah biaya, insentif & pajak')
        }
      />
    </div>
  )
}
