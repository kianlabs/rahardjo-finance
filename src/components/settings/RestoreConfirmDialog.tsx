import { Loader2, TriangleAlert } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { formatAuditTimestamp } from '@/lib/audit/auditLog'
import type { RestorePreview } from './useRestore'

interface RestoreConfirmDialogProps {
  fileName: string | null
  preview: RestorePreview
  disabled: boolean
  isRestoring: boolean
  onConfirm: () => void
}

export function RestoreConfirmDialog({ fileName, preview, disabled, isRestoring, onConfirm }: RestoreConfirmDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={disabled || isRestoring} className="w-fit">
          {isRestoring && <Loader2 className="animate-spin" />}
          {isRestoring ? 'Sedang memulihkan…' : 'Pulihkan data sekarang'}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-danger-soft text-danger-foreground">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Ganti semua data dengan isi backup?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="grid gap-2">
              <p>
                Semua data saat ini akan <strong className="text-foreground">dihapus dan diganti</strong> dengan isi file{' '}
                <span className="font-mono text-foreground">{fileName}</span> (dibuat{' '}
                {formatAuditTimestamp(preview.timestamp)}, <span className="num">{preview.totalRecords}</span> baris).
                Tindakan ini tidak bisa dibatalkan.
              </p>
              <p>
                Pastikan Anda sudah menekan <strong className="text-foreground">Cadangkan data sekarang</strong> untuk
                menyimpan kondisi data saat ini sebelum melanjutkan.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Ya, ganti semua data
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
