import { AlertCircle, AlertTriangle, Boxes, CheckCircle2, Wallet } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import type { StockSummary } from '@/types/warehouse'

interface WarehouseSummaryCardsProps {
  summary: StockSummary
  showCosts: boolean
}

// ADMIN sees stock value; BARISTA sees the safe count instead (no Rupiah).
export function WarehouseSummaryCards({ summary, showCosts }: WarehouseSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <KpiCard label="Total item" value={summary.totalItems.toLocaleString('id-ID')} icon={Boxes} />
      {showCosts ? (
        <KpiCard
          label="Nilai stok"
          value={<Money value={summary.totalStockValue} />}
          icon={Wallet}
          hint="Estimasi dari biaya default item"
        />
      ) : (
        <KpiCard label="Stok aman" value={summary.safeCount.toLocaleString('id-ID')} icon={CheckCircle2} tone="good" />
      )}
      <KpiCard
        label="Perlu restock"
        value={summary.needRestockCount.toLocaleString('id-ID')}
        icon={AlertTriangle}
        tone={summary.needRestockCount > 0 ? 'warn' : 'neutral'}
      />
      <KpiCard
        label="Habis"
        value={summary.outOfStockCount.toLocaleString('id-ID')}
        icon={AlertCircle}
        tone={summary.outOfStockCount > 0 ? 'bad' : 'neutral'}
      />
    </div>
  )
}
