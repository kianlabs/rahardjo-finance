import { ArrowRightLeft, Loader2 } from 'lucide-react'

interface WarehouseTransferActionsProps {
  isSubmitting: boolean
  onCancel: () => void
}

export function WarehouseTransferActions({
  isSubmitting,
  onCancel,
}: WarehouseTransferActionsProps) {
  return (
    <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-200">
      <button
        type="button"
        onClick={onCancel}
        disabled={isSubmitting}
        className="px-4 py-2 border border-neutral-200 rounded-lg text-coffee-800 hover:bg-neutral-100 font-medium cursor-pointer disabled:opacity-50"
      >
        Batal
      </button>
      <button
        type="submit"
        disabled={isSubmitting}
        className="flex items-center gap-1.5 px-4 py-2 bg-coffee-950 hover:bg-coffee-900 text-white rounded-lg font-semibold shadow-xs cursor-pointer disabled:opacity-50"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Memproses...</span>
          </>
        ) : (
          <>
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Kirim Transfer</span>
          </>
        )}
      </button>
    </div>
  )
}
