import { useMemo, useState } from 'react'
import { Settings2 } from 'lucide-react'

import { ExportMenu } from '@/components/common/ExportMenu'
import { ExcelImportDialog } from '@/components/excel/ExcelImportDialog'
import { ExcelToolbar } from '@/components/excel/ExcelToolbar'
import { FinanceHppSection } from '@/components/finance/FinanceHppSection'
import { FinancePnlSection } from '@/components/finance/FinancePnlSection'
import { fieldInputClass } from '@/components/finance/formParts'
import { HppStatusAlert } from '@/components/finance/HppStatusAlert'
import { groupMonthExpenses, otherExpenseLines } from '@/components/finance/pnlStatement'
import { RateSettingsDialog } from '@/components/finance/RateSettingsDialog'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useAuth } from '@/lib/auth/useAuth'
import { buildPnlExportSheets } from '@/lib/excel/exporters'
import { commitPnlExpenseImport, parsePnlExpenseImport } from '@/lib/excel/importers'
import { buildPnlExpenseTemplateSheets } from '@/lib/excel/templates'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { EMPTY_HPP_ERROR } from '@/lib/finance/api'
import { buildFinanceTables } from '@/lib/export/tables'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { financeViewSections, type FinanceView } from '@/lib/finance/view'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import {
  useExpenseCategoriesQuery,
  useExpensesQuery,
  useMonthCloseQuery,
} from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'
import type { PageId } from '@/types/navigation'


interface FinancePageProps {
  onNavigate?: (page: PageId) => void
  view?: FinanceView
}

export function FinancePage({ onNavigate, view = 'pnl' }: FinancePageProps) {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'ADMIN'
  const sections = financeViewSections(view)
  const [yearMonth, setYearMonth] = useState(currentJakartaYearMonth)
  const monthLabel = formatMonthIndonesian(yearMonth)
  const monthClose = useMonthCloseQuery(yearMonth)
  const expensesQuery = useExpensesQuery()
  const categoriesQuery = useExpenseCategoriesQuery()
  const invalidateFinance = useInvalidateFinance()
  const [showSettings, setShowSettings] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const pnl = monthClose.data?.pnl ?? null
  const error = monthClose.error ? errorMessage(monthClose.error) : null
  const isLoading = monthClose.isPending
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])
  const expenseLines = useMemo(() => {
    const grouped = groupMonthExpenses(expensesQuery.data ?? [], yearMonth)
    return otherExpenseLines(grouped, pnl?.otherExpenses ?? 0)
  }, [expensesQuery.data, yearMonth, pnl?.otherExpenses])

  function handleExportPnlExcel() {
    if (!isAdmin || !pnl) return
    downloadWorkbook(
      `laba-rugi-${yearMonth}`,
      buildPnlExportSheets(pnl, yearMonth, expenseLines),
    )
  }

  function handleDownloadTemplate() {
    if (!isAdmin) return
    downloadWorkbook(
      `template-pengeluaran-laba-rugi-${yearMonth}`,
      buildPnlExpenseTemplateSheets(yearMonth),
    )
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label htmlFor={`finance-month-${view}`}>Periode</Label>
          <Input
            id={`finance-month-${view}`}
            type="month"
            value={yearMonth}
            onChange={(e) => e.target.value && setYearMonth(e.target.value)}
            className={`w-44 ${fieldInputClass}`}
          />
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <ExcelToolbar
              onExport={handleExportPnlExcel}
              exportDisabled={!pnl || isLoading}
              exportLabel="Ekspor Excel"
              canImport={isAdmin}
              onDownloadTemplate={handleDownloadTemplate}
              onOpenImport={() => setImportOpen(true)}
            />
            {sections.showToolbar && (
              <>
                <ExportMenu
                  label="Ekspor laporan"
                  filename={`laporan-keuangan-${yearMonth}`}
                  getTables={() => (pnl ? buildFinanceTables(pnl, monthLabel) : [])}
                  disabled={!pnl || isLoading}
                  className="h-9"
                />
                <Button type="button" variant="outline" onClick={() => setShowSettings(true)}>
                  <Settings2 />
                  Atur tarif
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {isLoading && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      )}

      {!isLoading && !pnl && error === EMPTY_HPP_ERROR && (
        <EmptyState
          title="Belum ada data keuangan bulan ini"
          description={`Belum ada konsumsi bahan atau omzet tercatat untuk ${monthLabel || 'bulan ini'}. Isi laporan shift terlebih dahulu, lalu kembali ke halaman ini.`}
          actionLabel="Buka laporan shift"
          onAction={() => onNavigate?.('shift')}
        />
      )}

      {!isLoading && !pnl && error && error !== EMPTY_HPP_ERROR && (
        <ErrorState title="Laba rugi gagal dimuat" message={error} onRetry={() => void monthClose.refetch()} />
      )}

      {pnl && (
        <>
          <HppStatusAlert pnl={pnl} onNavigate={onNavigate} />
          {sections.showPnlTable && <FinancePnlSection pnl={pnl} yearMonth={yearMonth} monthLabel={monthLabel} />}
          {sections.showHppCards && (
            <FinanceHppSection pnl={pnl} yearMonth={yearMonth} monthLabel={monthLabel} onNavigate={onNavigate} />
          )}
        </>
      )}

      {sections.showRateSettings && (
        <RateSettingsDialog
          open={showSettings}
          onOpenChange={setShowSettings}
          incentiveRate={pnl?.incentiveRate ?? null}
          taxRate={pnl?.taxRate ?? null}
          onSaved={invalidateFinance}
        />
      )}

      {isAdmin && (
        <ExcelImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          title={`Impor Pengeluaran Laba Rugi — ${monthLabel}`}
          description={`Unggah file Excel Pengeluaran Tidak Langsung untuk periode ${monthLabel} (${yearMonth}). HPP, Insentif, Pajak, dan Laba Bersih dihitung otomatis.`}
          previewColumns={['Tanggal', 'Kategori', 'Nominal', 'Referensi', 'Catatan']}
          parseWorkbook={(wb) => parsePnlExpenseImport(wb, categories, yearMonth)}
          onCommit={commitPnlExpenseImport}
          onCompleted={invalidateFinance}
          onDownloadTemplate={handleDownloadTemplate}
        />
      )}
    </div>
  )
}
