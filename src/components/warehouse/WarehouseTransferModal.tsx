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
          <DialogTitle>Ambil stok ke bar</DialogTitle>
          <DialogDescription>
            Dari gudang utama (WH_MAIN) ke meja bar (BAR_OPS). Setiap transfer dicatat sebagai mutasi stok.
          </DialogDescription>
        </DialogHeader>

        <div>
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
