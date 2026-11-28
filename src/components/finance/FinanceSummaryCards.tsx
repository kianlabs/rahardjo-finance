import { Banknote, Calculator, Coins, Percent, PiggyBank, Receipt, Scale, TrendingUp } from 'lucide-react'

import { FormulaTooltip } from '@/components/common/FormulaTooltip'
import { KpiCard } from '@/components/common/KpiCard'
import { pnlNetProfit, type PnlView } from '@/lib/finance/calc'
import { MoneyOrPending, Rupiah } from './formParts'
import { HppItemsCard } from './HppItemsCard'

interface FinanceSummaryCardsProps {
  pnl: PnlView
  monthLabel: string
  scope?: 'full' | 'comparison'
}

const HPP_HINT: Record<PnlView['hppStatus'], string> = {
  ready: 'Konsumsi × biaya perolehan rata-rata tertimbang.',
  empty: 'Belum ada konsumsi posted untuk penjualan, kalibrasi, waste, atau kedaluwarsa pada bulan ini.',
  missing_cost:
    'Ada konsumsi tanpa biaya perolehan dari Penerimaan Barang berstatus POSTED maupun Belanja Bulanan. Harga default item tidak dipakai.',
}

function ProfitCards({ pnl }: { pnl: PnlView }) {
  if (pnl.grossProfit === null) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Laba kotor dan laba bersih tidak ditampilkan karena HPP aktual belum lengkap.
      </p>
    )
  }
  const after = pnl.profitAfterIncentiveAndTax
  const net = pnlNetProfit(pnl)
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <KpiCard
        label="Laba kotor"
        value={<Rupiah value={pnl.grossProfit} />}
        icon={TrendingUp}
        tone={pnl.grossProfit < 0 ? 'bad' : 'good'}
        hint={
          <span className="inline-flex items-center gap-1">
            <span>Pendapatan kotor dikurangi HPP aktual.</span>
            <FormulaTooltip
              title="Laba Kotor"
              formula="Pendapatan Kotor − HPP Aktual"
              description="Margin kotor sebelum biaya operasional, insentif, dan pajak."
            />
          </span>
        }
      />
      <KpiCard
        label="Insentif"
        value={<Rupiah value={pnl.incentive} />}
        icon={Coins}
        hint="Nominal insentif manual bulan ini."
      />
      <KpiCard
        label="Pajak"
        value={<Rupiah value={pnl.tax} />}
        icon={Calculator}
        hint="Total pajak dari input Rekapan Keuangan."
      />
      <KpiCard
        label="Laba kotor setelah insentif dan pajak"
        value={<MoneyOrPending value={after} />}
        icon={PiggyBank}
        tone={after === null ? 'neutral' : after < 0 ? 'bad' : 'good'}
        hint="Sebelum dipotong biaya operasional."
      />
      <KpiCard
        label="Laba bersih"
        value={<MoneyOrPending value={net} />}
        icon={PiggyBank}
        tone={net === null ? 'neutral' : net < 0 ? 'bad' : 'good'}
        hint={
          <span className="inline-flex items-center gap-1">
            <span>Laba kotor dikurangi biaya operasional, insentif, dan pajak.</span>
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

/** Month-close summary as cards: revenue, 40% comparison, actual HPP, other expenses, profit and per-item HPP. */
export function FinanceSummaryCards({ pnl, monthLabel, scope = 'full' }: FinanceSummaryCardsProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Pendapatan kotor"
          value={<Rupiah value={pnl.recordedRevenue} />}
          icon={Banknote}
          hint={
            <span className="inline-flex items-center gap-1">
              <span>Nett Income dari menu Pendapatan untuk {monthLabel}.</span>
              <FormulaTooltip
                title="Pendapatan / Nett Income"
                formula="Omzet Moka − Pajak + GoFood + ShopeeFood"
                description="Total pendapatan bersih (Nett Income) bulan berjalan."
              />
            </span>
          }
        />
        <KpiCard
          label="Perbandingan 40% pendapatan"
          value={<Rupiah value={pnl.comparison40} />}
          icon={Scale}
          hint={
            <span className="inline-flex items-center gap-1">
              <span>40% dari pendapatan kotor bulan yang sama. Ini pembanding, bukan HPP aktual.</span>
              <FormulaTooltip
                title="Pembanding 40%"
                formula="40% × Pendapatan Kotor"
                description="Acuan batas wajar HPP sebesar 40% dari omzet, bukan nilai HPP aktual."
              />
            </span>
          }
        />
        <KpiCard
          label="HPP aktual"
          value={pnl.actualHpp === null ? <MoneyOrPending value={null} /> : <Rupiah value={pnl.actualHpp} />}
          icon={Percent}
          tone={pnl.hppStatus === 'ready' ? 'neutral' : 'warn'}
          hint={
            <span className="inline-flex items-center gap-1">
              <span>{HPP_HINT[pnl.hppStatus]}</span>
              <FormulaTooltip
                title="HPP Aktual (WAC)"
                formula="Σ (Konsumsi bahan × Biaya rata-rata tertimbang)"
                description="Weighted Average Cost dari Penerimaan Barang POSTED dan Belanja Bulanan."
              />
            </span>
          }
        />
        {scope === 'full' && (
          <KpiCard
            label="Pengeluaran lain"
            value={<Rupiah value={pnl.otherExpenses} />}
            icon={Receipt}
            hint="Biaya operasional bulan ini. Dikurangkan pada laba bersih."
          />
        )}
      </div>
      {scope === 'full' && <ProfitCards pnl={pnl} />}
      {pnl.items.length > 0 && <HppItemsCard pnl={pnl} />}
    </div>
  )
}
