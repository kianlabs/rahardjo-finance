import { Card } from '../ui/card'
import { Money } from '../common/Money'
import { todayIsoDate } from '../../lib/finance/presentation'
import { formatDateIndonesian } from '../../lib/monthly/dateUtils'
import type { StockSummary } from '../../types/warehouse'

interface WarehouseSummaryCardsProps {
  summary: StockSummary
  showCosts: boolean
}

export function WarehouseSummaryCards({ summary, showCosts }: WarehouseSummaryCardsProps) {
  // If costs are visible (Admin), show the exact 4 cards from mockup: Total Item, Total Nilai Stok, Item Perlu Restock, Item Habis
  // If costs hidden (Barista), show: Total Item, Stok Aman, Item Perlu Restock, Item Habis
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Card className="p-4 bg-white border border-neutral-200/90 shadow-2xs">
        <p className="text-xs font-medium text-coffee-600">Total Item</p>
        <p className="text-2xl font-bold font-mono tabular-nums text-coffee-950 mt-1">
          {summary.totalItems}
        </p>
        <p className="text-[10px] text-coffee-500 mt-1">per {formatDateIndonesian(todayIsoDate())}</p>
      </Card>

      {showCosts ? (
        <Card className="p-4 bg-white border border-neutral-200/90 shadow-2xs">
          <p className="text-xs font-medium text-coffee-600">Total Nilai Stok</p>
          <p className="text-xl md:text-2xl font-bold font-mono tabular-nums text-coffee-950 mt-1 truncate">
            <Money value={summary.totalStockValue} />
          </p>
          <p className="text-[10px] text-coffee-500 mt-1">per {formatDateIndonesian(todayIsoDate())}</p>
        </Card>
      ) : (
        <Card className="p-4 bg-white border border-neutral-200/90 shadow-2xs">
          <p className="text-xs font-medium text-coffee-600">Stok Aman</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 mt-1">
            {summary.safeCount}
          </p>
        </Card>
      )}

      <Card className="p-4 bg-white border border-neutral-200/90 shadow-2xs">
        <p className="text-xs font-medium text-coffee-600">Item Perlu Restock</p>
        <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-1">
          {summary.needRestockCount}
        </p>
      </Card>

      <Card className="p-4 bg-white border border-neutral-200/90 shadow-2xs">
        <p className="text-xs font-medium text-coffee-600">Item Habis</p>
        <p className="text-2xl font-bold font-mono tabular-nums text-red-600 mt-1">
          {summary.outOfStockCount}
        </p>
      </Card>
    </div>
  )
}
