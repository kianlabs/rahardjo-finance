import { useState } from 'react'
import { Loader2, Trash2, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { formatQuantity } from '@/lib/finance/money'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { deleteWarehouseStock, type WarehouseStockRow } from '@/lib/warehouse/warehouseStock'

interface WarehouseStockDeleteDialogProps {
  target: WarehouseStockRow | null
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}

export function WarehouseStockDeleteDialog({
  target,
  onOpenChange,
  onDeleted,
}: WarehouseStockDeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  function handleOpenChange(nextOpen: boolean) {
    if (isDeleting) return
    onOpenChange(nextOpen)
  }

  async function handleConfirm() {
    if (!target) return
    setIsDeleting(true)
    const result = await deleteWarehouseStock(target.id)
    setIsDeleting(false)

    if (!result.success) {
      toast.error(result.error || 'Gagal menghapus data stok gudang.')
      return
    }

    toast.success(`Stok gudang ${target.itemName} (${formatMonthIndonesian(target.periodMonth)}) dihapus`)
    onOpenChange(false)
    onDeleted()
  }

  const monthLabel = target ? formatMonthIndonesian(target.periodMonth) : ''

  return (
    <AlertDialog open={Boolean(target)} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-danger-soft text-danger-foreground">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Hapus stok gudang {target?.itemName ?? ''}?</AlertDialogTitle>
          <AlertDialogDescription>
            {target
              ? `Catatan stok gudang ${target.itemName} (${target.itemCode}) untuk periode ${monthLabel} dengan Stok Akhir ${formatQuantity(target.endingStock)} ${target.unitSymbol} akan dihapus permanen.`
              : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={() => void handleConfirm()}
          >
            {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
            {isDeleting ? 'Menghapus…' : 'Ya, hapus'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
