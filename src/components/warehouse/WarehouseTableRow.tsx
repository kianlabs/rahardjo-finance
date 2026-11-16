import { ArrowRightLeft } from 'lucide-react'

import type { GroupedStockItem } from '../../types/warehouse'

interface WarehouseTableRowProps {
  item: GroupedStockItem
  showCosts: boolean
  onTransfer: (item: GroupedStockItem) => void
}

export function WarehouseTableRow({ item, showCosts, onTransfer }: WarehouseTableRowProps) {
  return (
    <tr className="hover:bg-stone-50/70 transition-colors">
      <td className="py-3 px-4 font-mono font-medium text-stone-600">
        {item.itemCode}
      </td>

      <td className="py-3 px-4">
        <div className="font-semibold text-stone-900">{item.itemName}</div>
        <div className="text-[10px] text-stone-400">{item.categoryName}</div>
      </td>

      <td className="py-3 px-4 text-stone-600">{item.baseUnit}</td>

      <td className="py-3 px-4 text-right font-bold text-stone-900">
        {item.warehouseStock.toLocaleString('id-ID')}
      </td>

      <td className="py-3 px-4 text-right font-medium text-stone-700">
        {item.barStock.toLocaleString('id-ID')}
      </td>

      <td className="py-3 px-4 text-center">
        {item.status === 'aman' && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Aman
          </span>
        )}
        {item.status === 'restock' && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            Perlu Restock
          </span>
        )}
        {item.status === 'habis' && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
            Habis
          </span>
        )}
      </td>

      {showCosts && (
        <>
          <td className="py-3 px-4 text-right text-stone-600">
            {item.pricePerUnit !== undefined
              ? `Rp ${item.pricePerUnit.toLocaleString('id-ID')} / ${item.baseUnit}`
              : '-'}
          </td>
          <td className="py-3 px-4 text-right font-semibold text-stone-900">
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
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 hover:text-stone-900 shadow-2xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ArrowRightLeft className="w-3 h-3 text-stone-500" />
          <span>Ambil</span>
        </button>
      </td>
    </tr>
  )
}
