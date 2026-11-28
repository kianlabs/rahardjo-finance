import { Banknote, Percent, PiggyBank, TrendingUp } from 'lucide-react'

import { FormulaTooltip } from '@/components/common/FormulaTooltip'
import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { pnlNetProfit, type PnlView } from '@/lib/finance/calc'
import { MoneyOrPending } from './formParts'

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
  const net = pnlNetProfit(pnl)
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Pendapatan kotor"
        value={<Money value={revenue} />}
        icon={Banknote}
        hint={
          <span className="inline-flex items-center gap-1">
            <span>Nett Income dari menu Pendapatan</span>
            <FormulaTooltip
              title="Pendapatan / Nett Income"
              formula="Omzet Moka − Pajak + GoFood + ShopeeFood"
              description="Total pendapatan bersih (Nett Income) tercatat pada bulan ini."
            />
          </span>
        }
      />
      <KpiCard
        label="HPP aktual"
        value={<MoneyOrPending value={pnl.actualHpp} />}
        icon={Percent}
        tone={pnl.actualHpp === null ? 'warn' : pnl.actualHpp > pnl.comparison40 ? 'bad' : 'good'}
        hint={
          <span className="inline-flex items-center gap-1">
            <span>{ratioHint(pnl.actualHpp, revenue, 'weighted average')}</span>
            <FormulaTooltip
              title="HPP Aktual (WAC)"
              formula="Σ (Konsumsi bahan × Biaya rata-rata tertimbang)"
              description="Weighted Average Cost dari Penerimaan Barang POSTED dan Belanja Bulanan."
            />
          </span>
        }
      />
      <KpiCard
        label="Laba kotor"
        value={<MoneyOrPending value={gross} />}
        icon={TrendingUp}
        tone={gross === null ? 'neutral' : gross < 0 ? 'bad' : 'good'}
        hint={
          <span className="inline-flex items-center gap-1">
            <span>{ratioHint(gross, revenue, 'pendapatan kotor − HPP aktual')}</span>
            <FormulaTooltip
              title="Laba Kotor"
              formula="Pendapatan Kotor − HPP Aktual"
              description="Margin kotor sebelum biaya operasional, insentif, dan pajak."
            />
          </span>
        }
      />
      <KpiCard
        label="Laba bersih"
        value={<MoneyOrPending value={net} />}
        icon={PiggyBank}
        tone={net === null ? 'neutral' : net < 0 ? 'bad' : 'good'}
        hint={
          <span className="inline-flex items-center gap-1">
            <span>
              {gross === null
                ? INCOMPLETE_HINT
                : ratioHint(net, revenue, 'setelah biaya, insentif & pajak')}
            </span>
            <FormulaTooltip
              title="Laba Bersih"
              formula="Laba Kotor − Biaya Operasional − Insentif − Pajak"
              description="Keuntungan bersih akhir setelah semua beban bulan ini."
            />
          </span>
        }
      />
    </div>
  )
}
