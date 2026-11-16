import { PackageOpen } from 'lucide-react'

import { WarehouseTablePagination } from './WarehouseTablePagination'
import { WarehouseTableRow } from './WarehouseTableRow'
import type { GroupedStockItem } from '../../types/warehouse'

interface WarehouseTableProps {
  items: GroupedStockItem[]
  totalItemsCount: number
  showCosts: boolean
  onTransferItem: (item: GroupedStockItem) => void
}

export function WarehouseTable({
  items,
  totalItemsCount,
  showCosts,
  onTransferItem,
}: WarehouseTableProps) {
  const colSpan = showCosts ? 9 : 7

  return (
    <div className="bg-white rounded-xl border border-stone-200/90 shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider text-[10px]">
              <th className="py-3 px-4">Kode</th>
              <th className="py-3 px-4">Item</th>
              <th className="py-3 px-4">Satuan</th>
              <th className="py-3 px-4 text-right">Stok Gudang</th>
              <th className="py-3 px-4 text-right">Stok Bar</th>
              <th className="py-3 px-4 text-center">Status</th>
              {showCosts && (
                <>
                  <th className="py-3 px-4 text-right">Harga/Unit</th>
                  <th className="py-3 px-4 text-right">Total Nilai</th>
                </>
              )}
              <th className="py-3 px-4 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 text-stone-800">
            {items.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="py-12 text-center text-stone-400">
                  <PackageOpen className="w-8 h-8 mx-auto mb-2 opacity-40 text-stone-500" />
                  <p className="text-xs font-medium text-stone-600">
                    Tidak ada item yang sesuai pencarian atau filter.
                  </p>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    Coba gunakan kata kunci lain atau pilih filter Semua.
                  </p>
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <WarehouseTableRow
                  key={item.itemId}
                  item={item}
                  showCosts={showCosts}
                  onTransfer={onTransferItem}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <WarehouseTablePagination
        displayedCount={items.length}
        totalCount={totalItemsCount}
      />
    </div>
  )
}
