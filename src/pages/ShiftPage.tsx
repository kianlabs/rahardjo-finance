import { FileSpreadsheet } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import { ShiftActions } from '@/components/shift/ShiftActions'
import { ShiftBanner } from '@/components/shift/ShiftBanner'
import { ShiftCorrectionPanel } from '@/components/shift/ShiftCorrectionPanel'
import { ShiftLoadingState } from '@/components/shift/ShiftLoadingState'
import { ShiftNotes } from '@/components/shift/ShiftNotes'
import { ShiftProgressCard } from '@/components/shift/ShiftProgressCard'
import { ShiftRevenueCard } from '@/components/shift/ShiftRevenueCard'
import { ShiftSelector } from '@/components/shift/ShiftSelector'
import { ShiftStockSection } from '@/components/shift/ShiftStockSection'
import { useShiftReport } from '@/components/shift/useShiftReport'
import { useAuth } from '@/lib/auth/useAuth'
import { canDeleteShiftReport, canManageShiftRevenue } from '@/lib/shift/permissions'

export interface ShiftPageProps {
  userId?: string
}

export function ShiftPage({ userId }: ShiftPageProps) {
  const { profile } = useAuth()
  const activeUserId = userId || profile?.id || ''
  const isAdmin = profile?.role === 'ADMIN'
  const showRevenue = canManageShiftRevenue(profile?.role)
  const shift = useShiftReport(activeUserId, { includeRevenue: showRevenue })
  const isDraft = shift.report?.status === 'DRAFT'
  const isOwner = !shift.report || shift.report.incharge_id === activeUserId
  const isReadOnly = !isDraft || !isOwner
  const isOther = Boolean(shift.report && shift.report.incharge_id !== activeUserId && !isAdmin)
  const canDelete = canDeleteShiftReport({ role: profile?.role, userId: activeUserId, report: shift.report })
  const hasLines = Boolean(shift.report && shift.lines.length > 0)
  const steps = [
    { label: 'Shift & tanggal', done: Boolean(shift.selectedDate && shift.selectedShiftId) },
    { label: 'Stok masuk & terjual', done: hasLines },
    { label: 'Kalibrasi & rusak', done: hasLines },
    ...(showRevenue ? [{ label: 'Setoran omzet', done: shift.revenueEntered }] : []),
    { label: 'Kirim laporan', done: shift.report?.status === 'SUBMITTED' || shift.report?.status === 'LOCKED' },
  ]

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-4 pb-12 md:gap-6">
      <ShiftProgressCard fullName={profile?.fullName} isAdmin={isAdmin} steps={steps} />
      <ShiftBanner
        status={shift.report?.status}
        submittedAt={shift.report?.submitted_at}
        isOtherUser={isOther}
        error={shift.error}
        successMessage={shift.successMsg}
      />
      <ShiftSelector
        selectedDate={shift.selectedDate}
        onChangeDate={shift.setSelectedDate}
        shifts={shift.shifts}
        selectedShiftId={shift.selectedShiftId}
        onSelectShiftId={shift.setSelectedShiftId}
        status={shift.report?.status ?? null}
        hasReport={Boolean(shift.report)}
      />
      {shift.isLoading ? (
        <ShiftLoadingState />
      ) : shift.report ? (
        <>
          <ShiftStockSection
            lines={shift.lines}
            isReadOnly={isReadOnly}
            canEditOpening={shift.canEditOpening}
            openingHint={shift.openingHint}
            errorsByItem={shift.errorsByItem}
            onChangeLine={shift.handleLineChange}
          />
          <Card>
            <CardHeader>
              <CardTitle>Catatan kejadian khusus</CardTitle>
              <CardDescription>Opsional, maksimal 500 karakter.</CardDescription>
            </CardHeader>
            <CardContent>
              <ShiftNotes notes={shift.notes} onChangeNotes={shift.setNotes} isReadOnly={isReadOnly} />
            </CardContent>
          </Card>
          {shift.report.status === 'SUBMITTED' && isAdmin && (
            <ShiftCorrectionPanel
              reportId={shift.report.id}
              lines={shift.lines}
              notes={shift.notes}
              onCorrected={shift.reload}
            />
          )}
          {showRevenue && (
            <ShiftRevenueCard
              reportId={shift.report.id}
              isDraft={isDraft}
              isOwner={isOwner}
              revenueEntered={shift.revenueEntered}
              onRevenueSaved={shift.reloadRevenueStatus}
            />
          )}
        </>
      ) : (
        <EmptyState
          icon={<FileSpreadsheet />}
          title="Belum ada laporan shift untuk tanggal ini"
          description="Pilih shift di atas, lalu tekan Mulai buat draf shift di bawah agar stok awal terisi otomatis dari stok bar."
          className="bg-card"
        />
      )}
      <ShiftActions
        hasReport={Boolean(shift.report)}
        reportStatus={shift.report?.status ?? null}
        isDraft={isDraft}
        isOwner={isOwner}
        canDelete={canDelete}
        isSaving={shift.isSaving}
        isSubmitting={shift.isSubmitting}
        isDeleting={shift.isDeleting}
        revenueEntered={shift.revenueEntered}
        showRevenueStatus={showRevenue}
        lines={shift.lines}
        onCreateDraft={shift.handleCreateDraft}
        onSaveDraft={shift.handleSaveDraft}
        onSubmitReport={shift.handleSubmitReport}
        onDeleteReport={shift.handleDeleteReport}
      />
    </div>
  )
}
