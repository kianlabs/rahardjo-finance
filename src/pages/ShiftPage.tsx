import { useAuth } from '../lib/auth/useAuth'
import { Card } from '../components/common/Card'
import { ShiftActions } from '../components/shift/ShiftActions'
import { ShiftBanner } from '../components/shift/ShiftBanner'
import { ShiftCorrectionPanel } from '../components/shift/ShiftCorrectionPanel'
import { ShiftNotes } from '../components/shift/ShiftNotes'
import { ShiftRevenueCard } from '../components/shift/ShiftRevenueCard'
import { ShiftSelector } from '../components/shift/ShiftSelector'
import { ShiftTable } from '../components/shift/ShiftTable'
import { useShiftReport } from '../components/shift/useShiftReport'

export interface ShiftPageProps {
  userId?: string
}

export function ShiftPage({ userId }: ShiftPageProps) {
  const { profile } = useAuth()
  const activeUserId = userId || profile?.id || ''
  const shift = useShiftReport(activeUserId)

  const isAdmin = profile?.role === 'ADMIN'
  const isDraft = shift.report?.status === 'DRAFT'
  const isOwner = !shift.report || shift.report.incharge_id === activeUserId
  const isReadOnly = !isDraft || !isOwner
  const isOther = Boolean(shift.report && shift.report.incharge_id !== activeUserId && !isAdmin)

  return (
    <div className="space-y-6">
      <Card title="Laporan Shift Operasional" subtitle="Pencatatan pemakaian bahan baku, hasil kalibrasi mesin, dan penjualan per shift">
        <div className="space-y-5">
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
            <div className="py-12 text-center text-xs text-coffee-600 animate-pulse">Memuat data laporan shift...</div>
          ) : shift.report ? (
            <>
              <ShiftTable lines={shift.lines} isReadOnly={isReadOnly} errorsByItem={shift.errorsByItem} onChangeLine={shift.handleLineChange} />
              <ShiftNotes notes={shift.notes} onChangeNotes={shift.setNotes} isReadOnly={isReadOnly} />
              {shift.report.status === 'SUBMITTED' && isAdmin && (
                <ShiftCorrectionPanel
                  reportId={shift.report.id}
                  lines={shift.lines}
                  notes={shift.notes}
                  onCorrected={shift.reload}
                />
              )}
              <ShiftRevenueCard
                reportId={shift.report.id}
                isDraft={isDraft}
                isOwner={isOwner}
                revenueEntered={shift.revenueEntered}
                onRevenueSaved={shift.reloadRevenueStatus}
              />
            </>
          ) : (
            <div className="py-10 text-center rounded-xl border border-dashed border-cream-300 bg-cream-50/50">
              <p className="text-sm font-medium text-coffee-900">Belum ada laporan untuk shift ini</p>
              <p className="text-xs text-coffee-600 mt-1">Klik tombol di bawah untuk membuat draf laporan shift baru dengan stok awal.</p>
            </div>
          )}
          <ShiftActions
            hasReport={Boolean(shift.report)}
            isDraft={isDraft}
            isOwner={isOwner}
            isSaving={shift.isSaving}
            isSubmitting={shift.isSubmitting}
            revenueEntered={shift.revenueEntered}
            onCreateDraft={shift.handleCreateDraft}
            onSaveDraft={shift.handleSaveDraft}
            onSubmitReport={shift.handleSubmitReport}
          />
        </div>
      </Card>
    </div>
  )
}
