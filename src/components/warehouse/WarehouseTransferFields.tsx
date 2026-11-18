import { AlertCircle } from 'lucide-react'
import type { GroupedStockItem } from '../../types/warehouse'

interface WarehouseTransferFieldsProps {
  items: GroupedStockItem[]
  selectedItemId: string
  onSelectItemId: (id: string) => void
  quantity: string
  onQuantityChange: (val: string) => void
  notes: string
  onNotesChange: (val: string) => void
  disabled: boolean
}

export function WarehouseTransferFields({
  items,
  selectedItemId,
  onSelectItemId,
  quantity,
  onQuantityChange,
  notes,
  onNotesChange,
  disabled,
}: WarehouseTransferFieldsProps) {
  const currentItem = items.find((i) => i.itemId === selectedItemId)
  const qtyNum = parseFloat(quantity) || 0
  const isOverStock = Boolean(currentItem && qtyNum > currentItem.warehouseStock)
  const afterWh = currentItem ? currentItem.warehouseStock - qtyNum : 0
  const afterBar = currentItem ? currentItem.barStock + qtyNum : 0

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="transfer-item" className="block text-xs font-bold text-coffee-950 mb-1">
          Pilih Item
        </label>
        <select
          id="transfer-item"
          value={selectedItemId}
          onChange={(e) => onSelectItemId(e.target.value)}
          disabled={disabled}
          className="w-full px-3 min-h-[44px] bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm font-semibold text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700"
        >
          {items.map((item) => (
            <option key={item.itemId} value={item.itemId}>
              [{item.itemCode}] {item.itemName} — Gudang: {item.warehouseStock.toLocaleString('id-ID')} {item.baseUnit}
            </option>
          ))}
        </select>
        {currentItem && (
          <p className="text-[11px] text-coffee-600 mt-1">
            Tersedia di Gudang:{' '}
            <span className="font-semibold text-coffee-900">
              {currentItem.warehouseStock.toLocaleString('id-ID')} {currentItem.baseUnit}
            </span>{' '}
            (Bar saat ini: {currentItem.barStock.toLocaleString('id-ID')} {currentItem.baseUnit})
          </p>
        )}
      </div>

      <div>
        <label htmlFor="transfer-qty" className="block text-xs font-bold text-coffee-950 mb-1">
          Jumlah Transfer ({currentItem?.baseUnit || 'Unit'})
        </label>
        <input
          id="transfer-qty"
          type="number"
          inputMode="decimal"
          step="any"
          value={quantity}
          onChange={(e) => onQuantityChange(e.target.value)}
          placeholder="Contoh: 500 atau 1000"
          disabled={disabled}
          className={`w-full px-3.5 min-h-[48px] bg-white border ${
            isOverStock ? 'border-red-400 ring-1 ring-red-400' : 'border-neutral-200'
          } rounded-xl text-base sm:text-lg font-bold text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700`}
        />
        {isOverStock ? (
          <p className="text-[11px] text-red-600 font-semibold flex items-center gap-1 mt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            Jumlah transfer melebihi stok yang ada di gudang!
          </p>
        ) : (
          <p className="text-[10px] text-coffee-500 mt-0.5">Maksimal 3 angka desimal.</p>
        )}
      </div>

      {/* Live Preview: Gudang setelah & Bar setelah */}
      {currentItem && (
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="p-3 rounded-xl bg-white border border-neutral-200">
            <div className="text-[11px] text-coffee-600 font-medium">Gudang setelah</div>
            <div
              className={`text-sm sm:text-base font-bold font-mono mt-0.5 ${
                afterWh < 0 ? 'text-red-700' : 'text-coffee-950'
              }`}
            >
              {afterWh.toLocaleString('id-ID')} {currentItem.baseUnit}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white border border-neutral-200">
            <div className="text-[11px] text-coffee-600 font-medium">Bar setelah</div>
            <div className="text-sm sm:text-base font-bold font-mono text-emerald-800 mt-0.5">
              {afterBar.toLocaleString('id-ID')} {currentItem.baseUnit}
            </div>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="transfer-notes" className="block text-xs font-bold text-coffee-950 mb-1">
          Catatan (Opsional)
        </label>
        <input
          id="transfer-notes"
          type="text"
          maxLength={200}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Alasan atau keterangan transfer..."
          disabled={disabled}
          className="w-full px-3.5 min-h-[44px] bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700"
        />
      </div>
    </div>
  )
}
