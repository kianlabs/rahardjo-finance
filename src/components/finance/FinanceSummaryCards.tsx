import { Banknote, Calculator, Coins, Percent, PiggyBank, Receipt, Scale, TrendingUp } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import type { PnlView } from '@/lib/finance/calc'
import { formatPercentFromRate } from '@/lib/finance/money'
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
  missing_cost: 'Ada konsumsi tanpa biaya perolehan dari penerimaan barang berstatus POSTED. Harga default item tidak dipakai.',
}

function rateValue(amount: number | null, rate: number | null, missing: string) {
  if (amount === null || rate === null) return <span className="text-base font-medium text-muted-foreground">{missing}</span>
  return <Rupiah value={amount} />
}

function ProfitCards({ pnl }: { pnl: PnlView }) {
  if (pnl.grossProfit === null) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Laba kotor, insentif, dan pajak tidak ditampilkan karena HPP aktual belum lengkap. Laba bersih juga tidak ditampilkan.
      </p>
    )
  }
  const after = pnl.profitAfterIncentiveAndTax
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Laba kotor" value={<Rupiah value={pnl.grossProfit} />} icon={TrendingUp} tone={pnl.grossProfit < 0 ? 'bad' : 'good'} hint="Omzet shift tercatat dikurangi HPP aktual." />
      <KpiCard
        label="Insentif"
        value={rateValue(pnl.incentive, pnl.incentiveRate, 'Tarif insentif belum ada')}
        icon={Coins}
        hint={pnl.incentiveRate === null ? undefined : `${formatPercentFromRate(pnl.incentiveRate)} dari laba kotor`}
      />
      <KpiCard
        label="Pajak"
        value={rateValue(pnl.tax, pnl.taxRate, 'Tarif pajak belum ada')}
        icon={Calculator}
        hint={pnl.taxRate === null ? undefined : `${formatPercentFromRate(pnl.taxRate)} dari laba kotor`}
      />
      <KpiCard
        label="Laba kotor setelah insentif dan pajak"
        value={<MoneyOrPending value={after} />}
        icon={PiggyBank}
        tone={after === null ? 'neutral' : after < 0 ? 'bad' : 'good'}
        hint="Pengeluaran lain tidak dipotong di sini. Laba bersih tidak dihitung."
      />
    </div>
  )
}

/** Month-close summary as cards: revenue, 40% comparison, actual HPP, other expenses, profit and per-item HPP. */
export function FinanceSummaryCards({ pnl, monthLabel, scope = 'full' }: FinanceSummaryCardsProps) {
  return (
    <div className="grid gap-4 md:gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Omzet shift tercatat"
          value={<Rupiah value={pnl.recordedRevenue} />}
          icon={Banknote}
          hint={`Jumlah omzet yang tercatat pada shift ${monthLabel}. Bukan definisi omzet kotor atau bersih.`}
        />
        <KpiCard
          label="Perbandingan 40% omzet"
          value={<Rupiah value={pnl.comparison40} />}
          icon={Scale}
          hint="40% dari omzet shift tercatat bulan yang sama. Ini pembanding, bukan HPP aktual."
        />
        <KpiCard
          label="HPP aktual"
          value={pnl.actualHpp === null ? <MoneyOrPending value={null} /> : <Rupiah value={pnl.actualHpp} />}
          icon={Percent}
          tone={pnl.hppStatus === 'ready' ? 'neutral' : 'warn'}
          hint={HPP_HINT[pnl.hppStatus]}
        />
        {scope === 'full' && (
          <KpiCard
            label="Pengeluaran lain"
            value={<Rupiah value={pnl.otherExpenses} />}
            icon={Receipt}
            hint="Jumlah pengeluaran pada bulan ini. Angka ini tidak dipotong dari laba."
          />
        )}
      </div>
      {scope === 'full' && <ProfitCards pnl={pnl} />}
      {pnl.items.length > 0 && <HppItemsCard pnl={pnl} />}
    </div>
  )
}
