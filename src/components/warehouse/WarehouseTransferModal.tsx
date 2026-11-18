import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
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
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">Transfer Gudang ke Bar</DialogTitle>
          <DialogDescription className="text-xs text-coffee-700">
            WH_MAIN ke BAR_OPS. Setiap transfer dicatat sebagai mutasi stok.
          </DialogDescription>
        </DialogHeader>

        <div className="pt-2">
          <WarehouseTransferForm
            items={items}
            preselectedItemId={preselectedItemId}
            onSuccess={onSuccess}
            onCancel={onClose}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
