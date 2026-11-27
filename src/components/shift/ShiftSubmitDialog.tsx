import { AlertTriangle, Send } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import type { ShiftLineInput } from '@/lib/shift/calc'
import { ClosingValue } from './ClosingValue'

interface ShiftSubmitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lines: ShiftLineInput[]
  revenueEntered: boolean
  showRevenueStatus?: boolean
  isSubmitting: boolean
  onConfirm: () => void
}

export function ShiftSubmitDialog({
  open,
  onOpenChange,
  lines,
  revenueEntered,
  showRevenueStatus = true,
  isSubmitting,
  onConfirm,
}: ShiftSubmitDialogProps) {
  const negativeCount = lines.filter((l) => l.closing_qty < 0).length
  const wasteCount = lines.filter((l) => l.waste_qty > 0 || l.calibration_qty > 0).length

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Kirim laporan shift?</AlertDialogTitle>
          <AlertDialogDescription>
            Setelah dikirim, laporan dikunci dan dicatat ke jurnal stok. Jika terjadi kesalahan, laporan dapat dihapus untuk kirim ulang atau dikoreksi oleh Admin.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-3 text-sm">
          {negativeCount > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft p-3 text-danger-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="num font-medium">{negativeCount}</span> item memiliki stok akhir minus. Pastikan terjual,
                kalibrasi, atau rusak tidak melebihi stok yang ada.
              </span>
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">
              Stok akhir (<span className="num">{lines.length}</span> item)
            </span>
            {wasteCount > 0 && <Badge variant="warn">{wasteCount} item ada kalibrasi/rusak</Badge>}
          </div>
          <ul className="max-h-52 divide-y overflow-y-auto rounded-md border">
            {lines.map((l) => (
              <li key={l.item_id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="truncate">{l.item_name || l.item_code}</span>
                <ClosingValue value={l.closing_qty} unit={l.unit_symbol} />
              </li>
            ))}
          </ul>
          {showRevenueStatus && (
            <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
              <span>Setoran omzet</span>
              {revenueEntered ? <Badge variant="good">Sudah dicatat</Badge> : <Badge variant="warn">Belum diisi</Badge>}
            </div>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Periksa lagi</AlertDialogCancel>
          <AlertDialogAction disabled={isSubmitting} onClick={onConfirm}>
            <Send />
            Ya, kirim laporan
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
