import type { StockSummary } from '../../types/warehouse'

interface WarehouseSummaryCardsProps {
  summary: StockSummary
  showCosts: boolean
}

export function WarehouseSummaryCards({ summary, showCosts }: WarehouseSummaryCardsProps) {
  return (
    <div className={`grid gap-4 ${showCosts ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'grid-cols-2 lg:grid-cols-4'}`}>
      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Total Item</p>
        <p className="text-2xl md:text-3xl font-extrabold text-stone-900 mt-1">
          {summary.totalItems}
        </p>
      </div>

      {showCosts && (
        <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs col-span-2 sm:col-span-1">
          <p className="text-xs font-medium text-stone-500">Total Nilai Stok</p>
          <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 truncate">
            Rp {summary.totalStockValue.toLocaleString('id-ID')}
          </p>
        </div>
      )}

      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Stok Aman</p>
        <p className="text-2xl md:text-3xl font-extrabold text-emerald-600 mt-1">
          {summary.safeCount}
        </p>
      </div>

      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Item Perlu Restock</p>
        <p className="text-2xl md:text-3xl font-extrabold text-amber-600 mt-1">
          {summary.needRestockCount}
        </p>
      </div>

      <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
        <p className="text-xs font-medium text-stone-500">Item Habis</p>
        <p className="text-2xl md:text-3xl font-extrabold text-red-600 mt-1">
          {summary.outOfStockCount}
        </p>
      </div>
    </div>
  )
}
