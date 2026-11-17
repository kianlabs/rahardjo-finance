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

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="transfer-item" className="block font-medium text-stone-700 mb-1">
          Pilih Item
        </label>
        <select
          id="transfer-item"
          value={selectedItemId}
          onChange={(e) => onSelectItemId(e.target.value)}
          disabled={disabled}
          className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:ring-1 focus:ring-coffee-800"
        >
          {items.map((item) => (
            <option key={item.itemId} value={item.itemId}>
              [{item.itemCode}] {item.itemName} — Gudang: {item.warehouseStock} {item.baseUnit}
            </option>
          ))}
        </select>
        {currentItem && (
          <p className="text-[11px] text-stone-500 mt-1">
            Tersedia di Gudang:{' '}
            <span className="font-semibold text-stone-800">
              {currentItem.warehouseStock} {currentItem.baseUnit}
            </span>{' '}
            (Bar: {currentItem.barStock} {currentItem.baseUnit})
          </p>
        )}
      </div>

      <div>
        <label htmlFor="transfer-qty" className="block font-medium text-stone-700 mb-1">
          Jumlah Transfer ({currentItem?.baseUnit || 'Unit'})
        </label>
        <input
          id="transfer-qty"
          type="number"
          step="any"
          value={quantity}
          onChange={(e) => onQuantityChange(e.target.value)}
          placeholder="Contoh: 500 atau 1000"
          disabled={disabled}
          className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:ring-1 focus:ring-coffee-800"
        />
        <p className="text-[10px] text-stone-400 mt-0.5">Maksimal 3 angka desimal.</p>
      </div>

      <div>
        <label htmlFor="transfer-notes" className="block font-medium text-stone-700 mb-1">
          Catatan (Opsional)
        </label>
        <input
          id="transfer-notes"
          type="text"
          maxLength={200}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Alasan / keterangan transfer..."
          disabled={disabled}
          className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:ring-1 focus:ring-coffee-800"
        />
      </div>
    </div>
  )
}
