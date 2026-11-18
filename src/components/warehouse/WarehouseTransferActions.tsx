import { ArrowRightLeft, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'

interface WarehouseTransferActionsProps {
  isSubmitting: boolean
  onCancel: () => void
}

export function WarehouseTransferActions({ isSubmitting, onCancel }: WarehouseTransferActionsProps) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
        Batal
      </Button>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" /> : <ArrowRightLeft />}
        {isSubmitting ? 'Memproses…' : 'Kirim transfer'}
      </Button>
    </DialogFooter>
  )
}
