import { useState } from 'react'
import { Check, CloudOff, FilePlus, Loader2, Save, Send, Trash2 } from 'lucide-react'
import { useDensity } from '@/app/density'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ShiftLineInput, ShiftReportStatus } from '@/lib/shift/calc'
import { ShiftDeleteDialog } from './ShiftDeleteDialog'
import { ShiftSubmitDialog } from './ShiftSubmitDialog'

const wibTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Jakarta',
})

interface ShiftActionsProps {
  hasReport: boolean
  reportStatus?: ShiftReportStatus | null
  isDraft: boolean
  isOwner: boolean
  canDelete?: boolean
  isSaving: boolean
  isAutoSaving?: boolean
  lastSavedAt?: Date | null
  autoSaveFailed?: boolean
  isSubmitting: boolean
  isDeleting?: boolean
  revenueEntered: boolean
  showRevenueStatus?: boolean
  lines?: ShiftLineInput[]
  onCreateDraft: () => void
  onSaveDraft: () => void
  onSubmitReport: () => void
  onDeleteReport?: (reason?: string) => Promise<boolean>
}

export function ShiftActions({
  hasReport,
  reportStatus,
  isDraft,
  isOwner,
  canDelete = false,
  isSaving,
  isAutoSaving = false,
  lastSavedAt = null,
  autoSaveFailed = false,
  isSubmitting,
  isDeleting = false,
  revenueEntered,
  showRevenueStatus = true,
  lines = [],
  onCreateDraft,
  onSaveDraft,
  onSubmitReport,
  onDeleteReport,
}: ShiftActionsProps) {
  const [showConfirm, setShowConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const isTouch = useDensity() === 'touch'

  if (!hasReport) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Mulai laporan shift</CardTitle>
          <CardDescription>
            Stok awal hanya dapat diinput di awal bulan (Shift 1 tanggal 1); setelah itu otomatis dari shift sebelumnya
            dan terkunci. Isi kolom Masuk untuk barang masuk shift ini.
          </CardDescription>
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

  const isBusy = isSaving || isSubmitting || isDeleting
  const isSubmitted = reportStatus === 'SUBMITTED'

  if (isDraft && isOwner) {
    const statusBadge = isAutoSaving ? (
      <Badge variant="neutral" role="status" aria-live="polite" className="gap-1.5 font-normal">
        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        Menyimpan…
      </Badge>
    ) : autoSaveFailed ? (
      <Badge variant="warn" role="status" aria-live="polite" className="gap-1.5 font-normal">
        <CloudOff className="size-3" aria-hidden="true" />
        Tertunda
      </Badge>
    ) : lastSavedAt ? (
      <Badge variant="good" role="status" aria-live="polite" className="gap-1.5 font-normal">
        <Check className="size-3" aria-hidden="true" />
        Tersimpan {wibTimeFormatter.format(lastSavedAt)} WIB
      </Badge>
    ) : null

    return (
      <>
        {isTouch ? (
          <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 rounded-xl border bg-background/95 p-2.5 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/85 lg:bottom-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {canDelete && onDeleteReport && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={isBusy}
                    aria-label="Hapus draf"
                    className="size-10 text-muted-foreground hover:text-danger-foreground"
                  >
                    {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 className="size-4" />}
                  </Button>
                )}
                {statusBadge}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <Button type="button" variant="outline" size="default" className="h-10" onClick={onSaveDraft} disabled={isBusy}>
                  {isSaving ? <Loader2 className="animate-spin" /> : <Save />}
                  Simpan
                </Button>
                <Button type="button" size="default" className="h-10" onClick={() => setShowConfirm(true)} disabled={isBusy}>
                  {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
                  {isSubmitting ? 'Mengirim…' : 'Kirim'}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Simpan atau kirim laporan</CardTitle>
              <CardDescription>Simpan draf selama shift berjalan. Kirim laporan setelah shift selesai.</CardDescription>
              {statusBadge && <CardAction>{statusBadge}</CardAction>}
            </CardHeader>
            <CardContent className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
              {canDelete && onDeleteReport && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={isBusy}
                  className="text-danger-foreground hover:text-danger-foreground sm:mr-auto"
                >
                  {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  Hapus draf
                </Button>
              )}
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
        )}
        <ShiftSubmitDialog
          open={showConfirm}
          onOpenChange={setShowConfirm}
          lines={lines}
          revenueEntered={revenueEntered}
          showRevenueStatus={showRevenueStatus}
          isSubmitting={isSubmitting}
          onConfirm={onSubmitReport}
        />
        {canDelete && onDeleteReport && (
          <ShiftDeleteDialog
            open={showDeleteConfirm}
            onOpenChange={setShowDeleteConfirm}
            isSubmitted={false}
            isDeleting={isDeleting}
            onConfirm={onDeleteReport}
          />
        )}
      </>
    )
  }

  if (canDelete && onDeleteReport && (isDraft || isSubmitted)) {
    return (
      <>
        <Card>
          <CardHeader>
            <CardTitle>{isSubmitted ? 'Hapus laporan terkirim' : 'Hapus draf laporan'}</CardTitle>
            <CardDescription>
              {isSubmitted
                ? 'Jika ada kesalahan kirim, hapus laporan ini untuk membalikkan efek stok dan membuat ulang laporan pada tanggal dan shift yang sama.'
                : 'Hapus draf laporan shift ini agar dapat dibuat ulang untuk tanggal dan shift yang sama.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-end">
            <Button
              type="button"
              variant="destructive"
              size="lg"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isBusy}
              className="w-full sm:w-auto"
            >
              {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              {isSubmitted ? 'Hapus laporan terkirim' : 'Hapus draf'}
            </Button>
          </CardContent>
        </Card>
        <ShiftDeleteDialog
          open={showDeleteConfirm}
          onOpenChange={setShowDeleteConfirm}
          isSubmitted={isSubmitted}
          isDeleting={isDeleting}
          onConfirm={onDeleteReport}
        />
      </>
    )
  }

  return null
}
