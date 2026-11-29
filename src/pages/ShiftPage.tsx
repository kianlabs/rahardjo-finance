import { useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'

import { FeatureGuide } from '@/components/common/FeatureGuide'
import { ExcelImportDialog } from '@/components/excel/ExcelImportDialog'
import { ExcelToolbar } from '@/components/excel/ExcelToolbar'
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
import { fetchMonthlyItemsWithMeta, fetchMonthlyShiftLines } from '@/lib/data/monthlyRecap'
import { fetchActiveItems } from '@/lib/data/shiftReports'
import { buildDailyMonthlyExportSheets } from '@/lib/excel/exporters'
import { commitDailyShiftImport, parseDailyShiftImport } from '@/lib/excel/importers'
import { buildDailyShiftTemplateSheets } from '@/lib/excel/templates'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { aggregateMonthlyDailyMatrix } from '@/lib/monthly/dailyMatrix'
import { formatMonthIndonesian, getMonthDateRange } from '@/lib/monthly/dateUtils'
import { canDeleteShiftReport, canManageShiftRevenue } from '@/lib/shift/permissions'
import type { ActiveItemWithUnit } from '@/lib/shift/calc'

export interface ShiftPageProps {
  userId?: string
}

export function ShiftPage({ userId }: ShiftPageProps) {
  const { profile } = useAuth()
  const activeUserId = userId || profile?.id || ''
  const isAdmin = profile?.role === 'ADMIN'
  const showRevenue = canManageShiftRevenue(profile?.role)
  const shift = useShiftReport(activeUserId, { includeRevenue: showRevenue })
  const [importOpen, setImportOpen] = useState(false)
  const [importItems, setImportItems] = useState<ActiveItemWithUnit[]>([])
  const selectedYearMonth = shift.selectedDate.slice(0, 7)

  async function handleExportMonthlyExcel() {
    const range = getMonthDateRange(selectedYearMonth)
    const [itemsRes, linesRes] = await Promise.all([
      fetchMonthlyItemsWithMeta(),
      fetchMonthlyShiftLines(
        range.startDate,
        range.endDateExclusive,
        isAdmin ? undefined : { inchargeId: activeUserId },
      ),
    ])
    if (itemsRes.error || !itemsRes.data) {
      toast.error(itemsRes.error || 'Gagal memuat daftar bahan.')
      return
    }
    if (linesRes.error || !linesRes.data) {
      toast.error(linesRes.error || 'Gagal memuat laporan shift bulanan.')
      return
    }
    const matrix = aggregateMonthlyDailyMatrix(itemsRes.data, linesRes.data, selectedYearMonth)
    const sheets = buildDailyMonthlyExportSheets(matrix, {
      ownerName: isAdmin ? undefined : profile?.fullName || 'Barista',
    })
    await downloadWorkbook(`daily-report-${selectedYearMonth}`, sheets)
  }

  async function handleDownloadTemplate() {
    if (!isAdmin) return
    const itemsRes = await fetchActiveItems()
    const refItems = (itemsRes.data ?? []).map((item) => ({
      code: item.code,
      name: item.name,
      unitSymbol: item.unit_symbol,
    }))
    return downloadWorkbook(
      `template-daily-report-${selectedYearMonth}`,
      buildDailyShiftTemplateSheets(selectedYearMonth, refItems),
    )
  }

  async function handleOpenImport() {
    if (!isAdmin) return
    const itemsRes = await fetchActiveItems()
    if (itemsRes.error || !itemsRes.data) {
      toast.error(itemsRes.error || 'Gagal memuat daftar item aktif.')
      return
    }
    setImportItems(itemsRes.data)
    setImportOpen(true)
  }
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
    <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] gap-4 pb-24 md:gap-6 lg:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          {isAdmin
            ? `Ekspor/Impor Excel periode ${formatMonthIndonesian(selectedYearMonth)}`
            : `Ekspor laporan shift Anda periode ${formatMonthIndonesian(selectedYearMonth)}`}
        </div>
        <ExcelToolbar
          onExport={handleExportMonthlyExcel}
          exportLabel="Ekspor Excel Bulanan"
          canImport={isAdmin}
          onDownloadTemplate={isAdmin ? handleDownloadTemplate : undefined}
          onOpenImport={isAdmin ? () => void handleOpenImport() : undefined}
        />
      </div>
      <FeatureGuide
        title="Cara isi Laporan Shift"
        summary="Panduan cepat pengisian stok harian meja bar di HP atau tablet."
        steps={[
          'Pilih tanggal dan giliran Shift (Shift 1 Pagi atau Shift 2 Sore), lalu tekan "Mulai buat draf shift".',
          'Gunakan tombol kategori (Biji Kopi, Susu & Dairy, dll.) atau kotak cari untuk menemukan bahan dengan cepat.',
          'Isi kolom Masuk (jika ambil bahan dari gudang) dan Terjual (pemakaian shift). Tap "+ Kalibrasi / Rusak" bila ada bahan kalibrasi atau rusak.',
          'Draf tersimpan otomatis setiap selesai mengetik. Di akhir shift, tekan "Kirim" agar stok akhir diteruskan ke shift berikutnya.',
        ]}
        tip="Stok awal hanya diisi manual pada Shift 1 tanggal 1 tiap bulan; hari-hari berikutnya otomatis ditarik dari stok akhir shift sebelumnya."
      />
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
        isAutoSaving={shift.isAutoSaving}
        lastSavedAt={shift.lastSavedAt}
        autoSaveFailed={shift.autoSaveFailed}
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

      {isAdmin && (
        <ExcelImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          title={`Impor Daily Report Shift — ${formatMonthIndonesian(selectedYearMonth)}`}
          description={`Unggah file Excel sesuai template Daily Report untuk periode ${selectedYearMonth}. Kolom Close dihitung otomatis.`}
          previewColumns={['Tanggal', 'Shift', 'Bahan', 'Open', 'Masuk', 'Terjual', 'Kalibrasi', 'Rusak']}
          parseWorkbook={(wb) =>
            parseDailyShiftImport(wb, importItems, shift.shifts, selectedYearMonth)
          }
          onCommit={(validRows) => commitDailyShiftImport(validRows, activeUserId, importItems)}
          onCompleted={() => void shift.reload()}
          onDownloadTemplate={handleDownloadTemplate}
        />
      )}
    </div>
  )
}
