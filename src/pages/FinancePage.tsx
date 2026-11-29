import { useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Settings2,
} from 'lucide-react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { FeatureGuide } from '@/components/common/FeatureGuide'
import { FinanceHppSection } from '@/components/finance/FinanceHppSection'
import { FinancePnlSection } from '@/components/finance/FinancePnlSection'
import { fieldInputClass } from '@/components/finance/formParts'
import { HppStatusAlert } from '@/components/finance/HppStatusAlert'
import { RateSettingsDialog } from '@/components/finance/RateSettingsDialog'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth/useAuth'
import { buildPnlExportSheets } from '@/lib/excel/exporters'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { downloadCsv, tablesToCsv } from '@/lib/export/csv'
import { buildFinanceTables } from '@/lib/export/tables'
import { EMPTY_HPP_ERROR } from '@/lib/finance/api'
import { groupMonthExpenses, otherExpenseLines } from '@/lib/finance/pnlStatement'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { financeViewSections, type FinanceView } from '@/lib/finance/view'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import {
  useExpensesQuery,
  useMonthCloseQuery,
} from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'
import type { PageId } from '@/types/navigation'

function shiftYearMonth(yearMonth: string, delta: -1 | 1): string {
  const [yStr, mStr] = yearMonth.split('-')
  const year = Number.parseInt(yStr, 10)
  const month = Number.parseInt(mStr, 10)
  if (Number.isNaN(year) || Number.isNaN(month)) return currentJakartaYearMonth()
  if (delta === -1 && month === 1) return `${year - 1}-12`
  if (delta === 1 && month === 12) return `${year + 1}-01`
  return `${year}-${String(month + delta).padStart(2, '0')}`
}

interface FinancePageProps {
  onNavigate?: (page: PageId) => void
  view?: FinanceView
}

export function FinancePage({ onNavigate, view }: FinancePageProps) {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeView: FinanceView =
    view ?? (rawTab === 'hpp' ? 'hpp' : 'pnl')
  const sections = financeViewSections(activeView)
  const currentMonth = currentJakartaYearMonth()
  const [yearMonth, setYearMonth] = useState(currentJakartaYearMonth)

  function handleTabChange(next: string) {
    const target: FinanceView = next === 'hpp' ? 'hpp' : 'pnl'
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        if (target === 'pnl') params.delete('tab')
        else params.set('tab', target)
        return params
      },
      { replace: true },
    )
  }
  const monthLabel = formatMonthIndonesian(yearMonth)
  const monthClose = useMonthCloseQuery(yearMonth)
  const expensesQuery = useExpensesQuery()
  const invalidateFinance = useInvalidateFinance()
  const [showSettings, setShowSettings] = useState(false)
  const [exporting, setExporting] = useState(false)
  const exportLock = useRef(false)

  const pnl = monthClose.data?.pnl ?? null
  const error = monthClose.error ? errorMessage(monthClose.error) : null
  const isLoading = monthClose.isPending
  const expenseLines = useMemo(() => {
    const grouped = groupMonthExpenses(expensesQuery.data ?? [], yearMonth)
    return otherExpenseLines(grouped, pnl?.otherExpenses ?? 0)
  }, [expensesQuery.data, yearMonth, pnl?.otherExpenses])

  async function handleUnifiedExport(format: 'xlsx' | 'csv') {
    if (!isAdmin || !pnl || exportLock.current) return
    exportLock.current = true
    setExporting(true)
    try {
      if (format === 'xlsx') {
        await downloadWorkbook(
          `laba-rugi-${yearMonth}`,
          buildPnlExportSheets(pnl, yearMonth, expenseLines),
        )
      } else {
        const tables = buildFinanceTables(pnl, monthLabel)
        downloadCsv(`laporan-keuangan-${yearMonth}.csv`, tablesToCsv(tables))
      }
    } catch {
      toast.error('Gagal membuat file ekspor. Coba lagi.')
    } finally {
      exportLock.current = false
      setExporting(false)
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {!view && (
            <Tabs value={activeView} onValueChange={handleTabChange}>
              <TabsList className="h-10 md:h-9">
                <TabsTrigger value="pnl" className="px-3">
                  Laba Rugi
                </TabsTrigger>
                <TabsTrigger value="hpp" className="px-3">
                  HPP &amp; Pemakaian
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={`finance-month-${activeView}`}>Periode</Label>
            <div className="inline-flex items-center rounded-md border bg-background p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setYearMonth((prev) => shiftYearMonth(prev, -1))}
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant={yearMonth === currentMonth ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setYearMonth(currentMonth)}
              >
                Bulan Ini
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setYearMonth((prev) => shiftYearMonth(prev, 1))}
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <Input
              id={`finance-month-${activeView}`}
              type="month"
              value={yearMonth}
              onChange={(e) => e.target.value && setYearMonth(e.target.value)}
              className={`w-44 ${fieldInputClass}`}
            />
          </div>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9"
                  disabled={!pnl || isLoading || exporting}
                  aria-busy={exporting}
                >
                  {exporting ? <Loader2 className="animate-spin" /> : <Download />}
                  {exporting ? 'Ekspor…' : sections.showToolbar ? 'Ekspor laporan' : 'Ekspor'}
                  <ChevronDown className="opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => void handleUnifiedExport('xlsx')}>
                  <FileSpreadsheet />
                  Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void handleUnifiedExport('csv')}>
                  <FileText />
                  CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {sections.showToolbar && (
              <Button type="button" variant="outline" onClick={() => setShowSettings(true)}>
                <Settings2 />
                Atur insentif &amp; pajak
              </Button>
            )}
          </div>
        )}
      </div>

      <FeatureGuide
        title="Cara membaca Laba Rugi & HPP"
        summary="Laporan otomatis yang menggabungkan omzet, HPP bahan baku, biaya operasional, insentif, dan pajak."
        steps={[
          'Pendapatan Kotor dan Pengeluaran Tidak Langsung (Listrik, Wifi, Gaji, Iuran, Sewa, dll.) ditarik otomatis dari menu Rekapan Keuangan.',
          'HPP Aktual (Weighted Average) dihitung otomatis dari pemakaian bahan di Laporan Shift dikalikan biaya rata-rata tertimbang.',
          'Klik tombol "Atur insentif & pajak" untuk mengisi nominal Insentif dan PPh bulan terpilih (kosongkan PPh jika ingin mengikuti angka dari Rekapan Keuangan).',
          'Gunakan tombol "Ekspor" untuk mengunduh laporan Laba Rugi & HPP ke format Excel atau CSV.',
        ]}
        tip="Pastikan seluruh Laporan Shift bulan terpilih sudah berstatus Submitted agar angka HPP Aktual akurat."
      />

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
          yearMonth={yearMonth}
          monthLabel={monthLabel}
          currentIncentive={pnl?.incentive ?? 0}
          currentManualTax={monthClose.data?.manualTaxAmount ?? null}
          recapTax={monthClose.data?.recapTaxAmount ?? 0}
          onSaved={invalidateFinance}
        />
      )}
    </div>
  )
}
