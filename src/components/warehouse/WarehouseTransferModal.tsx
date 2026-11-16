import { X } from 'lucide-react'

import { WarehouseTransferForm } from './WarehouseTransferForm'
import type { GroupedStockItem } from '../../types/warehouse'

interface WarehouseTransferModalProps {
  isOpen: boolean
  onClose: () => void
  items: GroupedStockItem[]
  preselectedItemId?: string | null
  onSuccess: (message: string) => void
}

export function WarehouseTransferModal({
  isOpen,
  onClose,
  items,
  preselectedItemId,
  onSuccess,
}: WarehouseTransferModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-stone-900">Ambil dari Gudang ke Bar</h2>
            <p className="text-[11px] text-stone-500">Mutasi internal WH_MAIN &rarr; BAR_OPS</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <WarehouseTransferForm
            items={items}
            preselectedItemId={preselectedItemId}
            onSuccess={onSuccess}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  )
}
