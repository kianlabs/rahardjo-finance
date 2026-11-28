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
import {
  deleteDailyFinancialRecap,
  type DailyFinancialRecapRow,
} from '@/lib/finance/financialRecap'
import { formatRupiah } from '@/lib/finance/money'

interface FinancialRecapDeleteDialogProps {
  target: DailyFinancialRecapRow | null
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}

export function FinancialRecapDeleteDialog({
  target,
  onOpenChange,
  onDeleted,
}: FinancialRecapDeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  function handleOpenChange(nextOpen: boolean) {
    if (isDeleting) return
    onOpenChange(nextOpen)
  }

  async function handleConfirm() {
    if (!target) return
    setIsDeleting(true)
    const result = await deleteDailyFinancialRecap(target.id)
    setIsDeleting(false)

    if (!result.success) {
      toast.error(result.error || 'Gagal menghapus data rekapan harian.')
      return
    }

    toast.success(`Rekapan tanggal ${target.entryDate} dihapus`)
    onOpenChange(false)
    onDeleted()
  }

  return (
    <AlertDialog open={Boolean(target)} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-danger-soft text-danger-foreground">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Hapus rekapan tanggal {target?.entryDate ?? ''}?</AlertDialogTitle>
          <AlertDialogDescription>
            {target
              ? `Catatan harian tanggal ${target.entryDate} dengan Nett Income ${formatRupiah(target.nettIncome)} dan Total Pengeluaran ${formatRupiah(target.totalPengeluaran)} akan dihapus permanen. Rekap bulanan akan diperbarui otomatis.`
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
