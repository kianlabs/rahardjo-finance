import { useState } from 'react'
import { FilePlus, Loader2, Save, Send } from 'lucide-react'
import { useDensity } from '@/app/density'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ShiftLineInput } from '@/lib/shift/calc'
import { ShiftSubmitDialog } from './ShiftSubmitDialog'

interface ShiftActionsProps {
  hasReport: boolean
  isDraft: boolean
  isOwner: boolean
  isSaving: boolean
  isSubmitting: boolean
  revenueEntered: boolean
  lines?: ShiftLineInput[]
  onCreateDraft: () => void
  onSaveDraft: () => void
  onSubmitReport: () => void
}

export function ShiftActions({
  hasReport,
  isDraft,
  isOwner,
  isSaving,
  isSubmitting,
  revenueEntered,
  lines = [],
  onCreateDraft,
  onSaveDraft,
  onSubmitReport,
}: ShiftActionsProps) {
  const [showConfirm, setShowConfirm] = useState(false)
  const isTouch = useDensity() === 'touch'

  if (!hasReport) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Mulai laporan shift</CardTitle>
          <CardDescription>Stok awal otomatis dari stok bar dan tidak bisa diubah. Isi Masuk 1/2 hanya untuk barang yang diambil dari gudang hari ini.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" size="lg" onClick={onCreateDraft} disabled={isSaving} className="w-full sm:w-auto">
            {isSaving ? <Loader2 className="animate-spin" /> : <FilePlus />}
            {isSaving ? 'Menyiapkan draf...' : 'Mulai buat draf shift'}
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!isDraft || !isOwner) return null
  const isBusy = isSaving || isSubmitting

  // On touch devices the save/submit bar stays reachable above the bottom navigation.
  return (
    <>
      <Card className={isTouch ? 'sticky bottom-20 z-20 shadow-lg lg:bottom-4' : undefined}>
        <CardHeader>
          <CardTitle>Simpan atau kirim laporan</CardTitle>
          <CardDescription>Simpan draf selama shift berjalan. Kirim laporan setelah shift selesai.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" size="lg" onClick={onSaveDraft} disabled={isBusy}>
            {isSaving ? <Loader2 className="animate-spin" /> : <Save />}
            Simpan draf
          </Button>
          <Button type="button" size="lg" onClick={() => setShowConfirm(true)} disabled={isBusy}>
            {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
            {isSubmitting ? 'Mengirim...' : 'Periksa & kirim laporan'}
          </Button>
        </CardContent>
      </Card>
      <ShiftSubmitDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        lines={lines}
        revenueEntered={revenueEntered}
        isSubmitting={isSubmitting}
        onConfirm={onSubmitReport}
      />
    </>
  )
}
