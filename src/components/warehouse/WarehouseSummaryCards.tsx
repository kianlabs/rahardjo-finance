import { Card } from '../ui/card'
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
      <Card className="p-4 bg-white border border-cream-200/90 shadow-2xs">
        <p className="text-xs font-medium text-coffee-600">Total Item</p>
        <p className="text-2xl font-bold font-mono text-coffee-950 mt-1">
          {summary.totalItems}
        </p>
      </Card>

      {showCosts ? (
        <Card className="p-4 bg-white border border-cream-200/90 shadow-2xs">
          <p className="text-xs font-medium text-coffee-600">Total Nilai Stok</p>
          <p className="text-xl md:text-2xl font-bold font-mono text-coffee-950 mt-1 truncate">
            Rp {summary.totalStockValue.toLocaleString('id-ID')}
          </p>
        </Card>
      ) : (
        <Card className="p-4 bg-white border border-cream-200/90 shadow-2xs">
          <p className="text-xs font-medium text-coffee-600">Stok Aman</p>
          <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">
            {summary.safeCount}
          </p>
        </Card>
      )}

      <Card className="p-4 bg-white border border-cream-200/90 shadow-2xs">
        <p className="text-xs font-medium text-coffee-600">Item Perlu Restock</p>
        <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
          {summary.needRestockCount}
        </p>
      </Card>

      <Card className="p-4 bg-white border border-cream-200/90 shadow-2xs">
        <p className="text-xs font-medium text-coffee-600">Item Habis</p>
        <p className="text-2xl font-bold font-mono text-red-600 mt-1">
          {summary.outOfStockCount}
        </p>
      </Card>
    </div>
  )
}
