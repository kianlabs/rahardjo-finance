import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router'

import { FeatureGuide } from '@/components/common/FeatureGuide'
import { ExcelImportDialog } from '@/components/excel/ExcelImportDialog'
import { createFinancialRecapColumns } from '@/components/finance/financialRecapColumns'
import { FinancialRecapDailyTab } from '@/components/finance/FinancialRecapDailyTab'
import { FinancialRecapDeleteDialog } from '@/components/finance/FinancialRecapDeleteDialog'
import { FinancialRecapExpenseTab } from '@/components/finance/FinancialRecapExpenseTab'
import { FinancialRecapFormDialog } from '@/components/finance/FinancialRecapFormDialog'
import { FinancialRecapRevenueTab } from '@/components/finance/FinancialRecapRevenueTab'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ErrorState } from '@/components/ui/states'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { buildFinancialRecapExportSheets } from '@/lib/excel/exporters'
import { commitFinancialRecapImport, parseFinancialRecapImport } from '@/lib/excel/importers'
import { buildFinancialRecapTemplateSheets } from '@/lib/excel/templates'
import { downloadWorkbook } from '@/lib/excel/workbook'
import {
  aggregateMonthlyFinancialRecaps,
  calculateOverallFinancialRecapTotal,
  currentJakartaDate,
  type DailyFinancialRecapRow,
} from '@/lib/finance/financialRecap'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { formatMonthIndonesian, getPreviousYearMonth } from '@/lib/monthly/dateUtils'
import { useDailyFinancialRecapsQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

type RecapTab = 'daily' | 'revenue' | 'expense'

function shiftYearMonth(yearMonth: string, delta: -1 | 1): string {
  const [yStr, mStr] = yearMonth.split('-')
  const year = Number.parseInt(yStr, 10)
  const month = Number.parseInt(mStr, 10)
  if (Number.isNaN(year) || Number.isNaN(month)) return currentJakartaYearMonth()
  if (delta === -1 && month === 1) return `${year - 1}-12`
  if (delta === 1 && month === 12) return `${year + 1}-01`
  return `${year}-${String(month + delta).padStart(2, '0')}`
}

export function FinancialRecapPage() {
  const recapsQuery = useDailyFinancialRecapsQuery()
  const invalidateFinance = useInvalidateFinance()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawTab = searchParams.get('tab')
  const activeTab: RecapTab =
    rawTab === 'revenue' || rawTab === 'expense' ? rawTab : 'daily'

  function handleTabChange(nextTab: string) {
    const valid: RecapTab =
      nextTab === 'revenue' || nextTab === 'expense' ? nextTab : 'daily'
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (valid === 'daily') next.delete('tab')
        else next.set('tab', valid)
        return next
      },
      { replace: true },
    )
  }

  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<DailyFinancialRecapRow | null>(null)
  const [deleting, setDeleting] = useState<DailyFinancialRecapRow | null>(null)

  const currentMonth = currentJakartaYearMonth()
  const previousMonth = getPreviousYearMonth(currentMonth)

  const dailyRows = useMemo(() => recapsQuery.data ?? [], [recapsQuery.data])
  const monthlySummaries = useMemo(
    () => aggregateMonthlyFinancialRecaps(dailyRows),
    [dailyRows],
  )
  const overall = useMemo(
    () => calculateOverallFinancialRecapTotal(monthlySummaries),
    [monthlySummaries],
  )

  const filteredMonthlySummaries = useMemo(
    () =>
      selectedMonth
        ? monthlySummaries.filter((row) => row.periodMonth === selectedMonth)
        : monthlySummaries,
    [monthlySummaries, selectedMonth],
  )
  const filteredOverall = useMemo(
    () => calculateOverallFinancialRecapTotal(filteredMonthlySummaries),
    [filteredMonthlySummaries],
  )

  const filteredDailyRows = useMemo(
    () =>
      selectedMonth
        ? dailyRows.filter((row) => row.periodMonth === selectedMonth)
        : dailyRows,
    [dailyRows, selectedMonth],
  )

  const isLoading = recapsQuery.isPending
  const error = recapsQuery.error ? errorMessage(recapsQuery.error) : null

  const columns = useMemo(
    () =>
      createFinancialRecapColumns({
        onEdit: (row) => {
          setEditing(row)
          setFormOpen(true)
        },
        onDelete: (row) => setDeleting(row),
      }),
    [],
  )

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function stepMonth(delta: -1 | 1) {
    setSelectedMonth((prev) => {
      if (!prev) return delta === -1 ? previousMonth : currentMonth
      return shiftYearMonth(prev, delta)
    })
  }

  function toggleMonth(periodMonth: string) {
    setSelectedMonth((prev) => (prev === periodMonth ? '' : periodMonth))
  }

  const existingDates = useMemo(
    () => new Set(dailyRows.map((row) => row.entryDate)),
    [dailyRows],
  )
  const exportMonth = selectedMonth || currentMonth
  const exportPeriodLabel = selectedMonth
    ? formatMonthIndonesian(selectedMonth)
    : 'Semua Periode Tercatat'

  const defaultFormDate = selectedMonth
    ? `${selectedMonth}-01`
    : currentJakartaDate()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <FeatureGuide
        title="Cara pakai Rekapan Keuangan"
        summary="Mencatat omzet harian (Moka, GoFood, ShopeeFood) dan biaya operasional non-bahan baku."
        steps={[
          'Klik "Tambah Input Harian" untuk mencatat 1 baris per tanggal (atau gunakan tombol "Simpan & Tambah Lagi" untuk input beruntun).',
          'Isi Omzet Moka (termasuk Tax PB1 bila ada), GoFood, dan ShopeeFood. Nett Income dihitung otomatis.',
          'Isi pengeluaran non-bahan baku (Operasional, Listrik/Air, Wifi, Pajak PPh, Iuran, Gaji, Sewa) dan Saldo Cash harian.',
          'Untuk input banyak hari sekaligus, klik "Download Template" lalu unggah lewat "Impor Excel".',
        ]}
        tip="Pembelian bahan baku dicatat di menu Belanja Bulanan (bukan di kolom Operasional) agar HPP tidak terhitung dobel."
      />
      {error && (
        <ErrorState
          title="Rekapan keuangan gagal dimuat"
          message={error}
          onRetry={() => void recapsQuery.refetch()}
        />
      )}

      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabsList className="h-10 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
            <TabsTrigger value="daily" className="px-3">
              Input Harian
            </TabsTrigger>
            <TabsTrigger value="revenue" className="px-3">
              Ringkasan Pendapatan
            </TabsTrigger>
            <TabsTrigger value="expense" className="px-3">
              Ringkasan Pengeluaran
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-md border bg-background p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => stepMonth(-1)}
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant={selectedMonth === previousMonth ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setSelectedMonth(previousMonth)}
              >
                Bulan Lalu
              </Button>
              <Button
                type="button"
                variant={selectedMonth === currentMonth ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setSelectedMonth(currentMonth)}
              >
                Bulan Ini
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => stepMonth(1)}
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <Input
              type="month"
              aria-label="Filter bulan rekapan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 w-40 text-sm"
            />
            {selectedMonth && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedMonth('')}
              >
                Semua Bulan
              </Button>
            )}
          </div>
        </div>

        <TabsContent value="daily" className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
          <FinancialRecapDailyTab
            overall={overall}
            monthlySummaries={monthlySummaries}
            filteredDailyRows={filteredDailyRows}
            columns={columns}
            selectedMonth={selectedMonth}
            isLoading={isLoading}
            onToggleMonth={toggleMonth}
            onOpenCreate={openCreate}
            onExportExcel={() =>
              downloadWorkbook(
                selectedMonth ? `rekapan-keuangan-${selectedMonth}` : 'rekapan-keuangan-semua',
                buildFinancialRecapExportSheets(
                  filteredDailyRows,
                  filteredMonthlySummaries,
                  exportPeriodLabel,
                ),
              )
            }
            onDownloadTemplate={() =>
              downloadWorkbook(
                `template-rekapan-keuangan-${exportMonth}`,
                buildFinancialRecapTemplateSheets(exportMonth),
              )
            }
            onOpenImport={() => setImportOpen(true)}
          />
        </TabsContent>

        <TabsContent value="revenue" className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
          <FinancialRecapRevenueTab
            filteredOverall={filteredOverall}
            filteredMonthlySummaries={filteredMonthlySummaries}
            selectedMonth={selectedMonth}
            isLoading={isLoading}
          />
        </TabsContent>

        <TabsContent value="expense" className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
          <FinancialRecapExpenseTab
            filteredOverall={filteredOverall}
            filteredMonthlySummaries={filteredMonthlySummaries}
            selectedMonth={selectedMonth}
            isLoading={isLoading}
          />
        </TabsContent>
      </Tabs>

      <FinancialRecapFormDialog
        key={formOpen ? (editing?.id ?? 'new') : 'closed'}
        open={formOpen}
        onOpenChange={(nextOpen) => {
          setFormOpen(nextOpen)
          if (!nextOpen) setEditing(null)
        }}
        editing={editing}
        existingRows={dailyRows}
        defaultDate={defaultFormDate}
        onSaved={invalidateFinance}
      />

      <FinancialRecapDeleteDialog
        target={deleting}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleting(null)
        }}
        onDeleted={invalidateFinance}
      />

      <ExcelImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Impor Rekapan Keuangan (Input Harian)"
        description="Unggah file Excel sesuai template Rekapan Keuangan (atau ekspor sheet harian klien). Baris subtotal/TOTAL dan baris [CONTOH] otomatis dilewati."
        previewColumns={[
          'Tanggal',
          'Omzet Moka',
          'GoFood',
          'Shopee Food',
          'Total Pengeluaran',
          'Saldo Cash',
        ]}
        parseWorkbook={(wb) => parseFinancialRecapImport(wb, existingDates)}
        onCommit={commitFinancialRecapImport}
        onCompleted={invalidateFinance}
        onDownloadTemplate={() =>
          downloadWorkbook(
            `template-rekapan-keuangan-${exportMonth}`,
            buildFinancialRecapTemplateSheets(exportMonth),
          )
        }
      />
    </div>
  )
}
