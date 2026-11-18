import { AlertCircle, AlertTriangle, ArrowRightLeft, CheckCircle2 } from 'lucide-react'

import type { GroupedStockItem } from '../../types/warehouse'

interface WarehouseTableRowProps {
  item: GroupedStockItem
  showCosts: boolean
  onTransfer: (item: GroupedStockItem) => void
}

export function WarehouseTableRow({ item, showCosts, onTransfer }: WarehouseTableRowProps) {
  return (
    <tr className="hover:bg-neutral-100/60 transition-colors">
      <td className="py-3 px-4 font-mono font-medium text-coffee-600 text-xs">
        {item.itemCode}
      </td>

      <td className="py-3 px-4">
        <div className="font-bold text-coffee-950 text-xs sm:text-sm">{item.itemName}</div>
        <div className="text-[11px] text-coffee-600">{item.categoryName}</div>
      </td>

      <td className="py-3 px-4 text-coffee-700 font-medium">{item.baseUnit}</td>

      <td className="py-3 px-4 text-right font-bold text-coffee-950 font-mono tabular-nums text-xs sm:text-sm">
        {item.warehouseStock.toLocaleString('id-ID')}
      </td>

      <td className="py-3 px-4 text-right font-semibold text-coffee-800 font-mono tabular-nums text-xs sm:text-sm">
        {item.barStock.toLocaleString('id-ID')}
      </td>

      <td className="py-3 px-4 text-right text-coffee-700 font-mono tabular-nums text-xs sm:text-sm">
        {item.minStockAlert.toLocaleString('id-ID')}
      </td>

      <td className="py-3 px-4 text-center">
        {item.status === 'aman' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Aman</span>
          </span>
        )}
        {item.status === 'restock' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>Perlu Restock</span>
          </span>
        )}
        {item.status === 'habis' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-900 border border-red-200">
            <AlertCircle className="w-3.5 h-3.5 text-red-600" />
            <span>Habis</span>
          </span>
        )}
      </td>

      {showCosts && (
        <>
          <td className="py-3 px-4 text-right text-coffee-700 font-mono tabular-nums">
            {item.pricePerUnit !== undefined
              ? `Rp ${item.pricePerUnit.toLocaleString('id-ID')} / ${item.baseUnit}`
              : '-'}
          </td>
          <td className="py-3 px-4 text-right font-bold text-coffee-950 font-mono tabular-nums">
            {item.totalValue !== undefined
              ? `Rp ${item.totalValue.toLocaleString('id-ID')}`
              : '-'}
          </td>
        </>
      )}

      <td className="py-3 px-4 text-center">
        <button
          type="button"
          onClick={() => onTransfer(item)}
          disabled={item.warehouseStock <= 0}
          title={item.warehouseStock <= 0 ? 'Stok Gudang kosong' : 'Ambil dari Gudang ke Bar'}
          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-bold rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-coffee-900 shadow-2xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ArrowRightLeft className="w-3.5 h-3.5 text-coffee-700" />
          <span>Ambil</span>
        </button>
      </td>
    </tr>
  )
}
