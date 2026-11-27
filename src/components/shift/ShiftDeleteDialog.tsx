import { useState } from 'react'
import { Loader2, Trash2, TriangleAlert } from 'lucide-react'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface ShiftDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSubmitted: boolean
  isDeleting: boolean
  onConfirm: (reason?: string) => Promise<boolean>
}

export function ShiftDeleteDialog({
  open,
  onOpenChange,
  isSubmitted,
  isDeleting,
  onConfirm,
}: ShiftDeleteDialogProps) {
  const [reason, setReason] = useState('')

  function handleOpenChange(nextOpen: boolean) {
    if (isDeleting) return
    if (!nextOpen) setReason('')
    onOpenChange(nextOpen)
  }

  async function handleConfirm() {
    const ok = await onConfirm(isSubmitted ? reason : undefined)
    if (ok) {
      setReason('')
      onOpenChange(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-danger-soft text-danger-foreground">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>
            {isSubmitted ? 'Hapus laporan shift terkirim?' : 'Hapus draf laporan shift?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isSubmitted
              ? 'Laporan yang sudah dikirim akan dibatalkan dan dihapus. Efek stok dan omzet (jika ada) akan dibalikkan otomatis serta dicatat di audit log. Setelah dihapus, Anda dapat membuat draf baru untuk tanggal dan shift yang sama lalu mengirim ulang.'
              : 'Draf laporan shift ini beserta isian sementara akan dihapus. Anda dapat membuat draf baru untuk tanggal dan shift yang sama kapan saja.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isSubmitted && (
          <div className="grid gap-1.5">
            <Label htmlFor="shift-delete-reason">Alasan penghapusan (opsional)</Label>
            <Input
              id="shift-delete-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: salah input jumlah terjual, akan kirim ulang"
              maxLength={500}
              disabled={isDeleting}
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={() => void handleConfirm()}
          >
            {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
            {isDeleting
              ? 'Menghapus...'
              : isSubmitted
                ? 'Ya, hapus laporan terkirim'
                : 'Ya, hapus draf'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
