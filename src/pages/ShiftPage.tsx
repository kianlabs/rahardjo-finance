import { useAuth } from '../lib/auth/useAuth'
import { ShiftActions } from '../components/shift/ShiftActions'
import { ShiftBanner } from '../components/shift/ShiftBanner'
import { ShiftCorrectionPanel } from '../components/shift/ShiftCorrectionPanel'
import { ShiftNotes } from '../components/shift/ShiftNotes'
import { ShiftRevenueCard } from '../components/shift/ShiftRevenueCard'
import { ShiftSelector } from '../components/shift/ShiftSelector'
import { ShiftTable } from '../components/shift/ShiftTable'
import { useShiftReport } from '../components/shift/useShiftReport'
import { Coffee, FileSpreadsheet } from 'lucide-react'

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

  const steps = [
    { num: 1, label: 'Shift & Tanggal', done: Boolean(shift.selectedDate && shift.selectedShiftId) },
    { num: 2, label: 'Stok Masuk & Sisa', done: Boolean(shift.report && shift.lines.length > 0) },
    { num: 3, label: 'Kalibrasi & Waste', done: Boolean(shift.report && shift.lines.length > 0) },
    { num: 4, label: 'Setoran Omzet', done: shift.revenueEntered },
    { num: 5, label: 'Kirim Laporan', done: shift.report?.status === 'SUBMITTED' || shift.report?.status === 'LOCKED' },
  ]

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-coffee-950 via-coffee-900 to-coffee-800 p-6 rounded-3xl text-cream-50 shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-cream-200 text-xs font-semibold backdrop-blur-xs mb-2">
              <Coffee className="w-3.5 h-3.5 text-amber-300" />
              <span>Alat Kerja Harian Barista</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Laporan Shift Operasional Bar
            </h2>
            <p className="text-xs sm:text-sm text-cream-200 mt-1 max-w-xl">
              Catat bahan baku masuk dari gudang, kalibrasi grinder mesin kopi, sisa fisik meja bar, dan setoran omzet kasir dalam 5 langkah praktis.
            </p>
          </div>

          {/* Quick Barista Persona Pill */}
          <div className="flex items-center gap-3 bg-white/10 p-3 rounded-2xl backdrop-blur-xs shrink-0 self-start md:self-auto border border-white/10">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-coffee-950 flex items-center justify-center font-bold text-base shadow-xs">
              {profile?.fullName ? profile.fullName.charAt(0).toUpperCase() : 'B'}
            </div>
            <div>
              <div className="text-xs font-bold text-white leading-tight">
                {profile?.fullName || 'Barista Incharge'}
              </div>
              <div className="text-[11px] text-amber-200 font-medium">
                {isAdmin ? 'Peran: Administrator' : 'Peran: Barista Kasir'}
              </div>
            </div>
          </div>
        </div>

        {/* 5-Step Visual Workflow Progress Bar */}
        <div className="mt-6 pt-5 border-t border-white/10">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {steps.map((s) => (
              <div
                key={s.num}
                className={`flex items-center gap-2 p-2 rounded-xl transition-all ${
                  s.done
                    ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/30'
                    : 'bg-white/5 text-cream-300/80 border border-white/5'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    s.done
                      ? 'bg-emerald-400 text-emerald-950'
                      : 'bg-white/20 text-white'
                  }`}
                >
                  {s.done ? '✓' : s.num}
                </span>
                <span className="text-[11px] font-semibold truncate">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Form Body */}
      <div className="space-y-5">
        <ShiftBanner
          status={shift.report?.status}
          submittedAt={shift.report?.submitted_at}
          isOtherUser={isOther}
          error={shift.error}
          successMessage={shift.successMsg}
        />

        {/* Step 1: Selector */}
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
          <div className="py-16 text-center rounded-2xl bg-cream-50/70 border border-cream-200 space-y-3">
            <Coffee className="w-8 h-8 text-coffee-600 mx-auto animate-bounce" />
            <div className="text-sm font-semibold text-coffee-950">Memuat data shift operasional...</div>
            <p className="text-xs text-coffee-600">Menyiapkan inventaris bar dan rincian transaksi</p>
          </div>
        ) : shift.report ? (
          <>
            {/* Step 2 & 3: Shift Table / Cards */}
            <ShiftTable
              lines={shift.lines}
              isReadOnly={isReadOnly}
              errorsByItem={shift.errorsByItem}
              onChangeLine={shift.handleLineChange}
            />

            {/* Shift Notes */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-cream-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-coffee-950">
                  Catatan Kejadian Khusus di Bar (Opsional)
                </h4>
                <span className="text-[10px] text-coffee-600">Maks. 500 karakter</span>
              </div>
              <ShiftNotes
                notes={shift.notes}
                onChangeNotes={shift.setNotes}
                isReadOnly={isReadOnly}
              />
            </div>

            {/* Admin Correction Panel (Only when SUBMITTED & isAdmin) */}
            {shift.report.status === 'SUBMITTED' && isAdmin && (
              <ShiftCorrectionPanel
                reportId={shift.report.id}
                lines={shift.lines}
                notes={shift.notes}
                onCorrected={shift.reload}
              />
            )}

            {/* Step 4: Revenue Card */}
            <ShiftRevenueCard
              reportId={shift.report.id}
              isDraft={isDraft}
              isOwner={isOwner}
              revenueEntered={shift.revenueEntered}
              onRevenueSaved={shift.reloadRevenueStatus}
            />
          </>
        ) : (
          <div className="py-12 px-6 text-center rounded-2xl border-2 border-dashed border-cream-300 bg-cream-50/60 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-bold text-coffee-950">
                Belum Ada Laporan Shift untuk Tanggal Ini
              </h3>
              <p className="text-xs text-coffee-700 mt-1">
                Pilih shift di atas, lalu klik tombol <strong>Mulai Buat Draf Shift</strong> di bawah untuk menarik stok awal dari gudang dan shift sebelumnya.
              </p>
            </div>
          </div>
        )}

        {/* Step 5: Shift Actions */}
        <ShiftActions
          hasReport={Boolean(shift.report)}
          isDraft={isDraft}
          isOwner={isOwner}
          isSaving={shift.isSaving}
          isSubmitting={shift.isSubmitting}
          revenueEntered={shift.revenueEntered}
          lines={shift.lines}
          onCreateDraft={shift.handleCreateDraft}
          onSaveDraft={shift.handleSaveDraft}
          onSubmitReport={shift.handleSubmitReport}
        />
      </div>
    </div>
  )
}
