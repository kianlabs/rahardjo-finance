import type { StockSummary } from '../../types/warehouse'

interface WarehouseSummaryCardsProps {
  summary: StockSummary
}

export function WarehouseSummaryCards({ summary }: WarehouseSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Item */}
      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Total Item</p>
        <p className="text-2xl md:text-3xl font-extrabold text-stone-900 mt-1">
          {summary.totalItems}
        </p>
      </div>

      {/* 2. Total Nilai Stok */}
      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Total Nilai Stok</p>
        <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 truncate">
          Rp {summary.totalStockValue.toLocaleString('id-ID')}
        </p>
      </div>

      {/* 3. Item Perlu Restock */}
      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Item Perlu Restock</p>
        <p className="text-2xl md:text-3xl font-extrabold text-amber-600 mt-1">
          {summary.needRestockCount}
        </p>
      </div>

      {/* 4. Item Habis */}
      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Item Habis</p>
        <p className="text-2xl md:text-3xl font-extrabold text-red-600 mt-1">
          {summary.outOfStockCount}
        </p>
      </div>
    </div>
  )
}

