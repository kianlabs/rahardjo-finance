import { useMemo, useRef, useState } from 'react'
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { MonthlyDailyRecapTable } from '@/components/monthly/MonthlyDailyRecapTable'
import { MonthlyEditModal } from '@/components/monthly/MonthlyEditModal'
import { MonthlyLimitWatchCard } from '@/components/monthly/MonthlyLimitWatchCard'
import { MonthlyMonthPicker } from '@/components/monthly/MonthlyMonthPicker'
import { MonthlySummaryCards } from '@/components/monthly/MonthlySummaryCards'
import { MonthlyUsageTable } from '@/components/monthly/MonthlyUsageTable'
import type { MonthlyTab } from '@/components/monthly/monthlyColumns'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth/useAuth'
import { fetchMonthlyItemsWithMeta, fetchMonthlyShiftLines } from '@/lib/data/monthlyRecap'
import { buildDailyMonthlyExportSheets } from '@/lib/excel/exporters'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { downloadCsv, tablesToCsv } from '@/lib/export/csv'
import { buildMonthlyDailyMatrixTable, buildMonthlyTable } from '@/lib/export/tables'
import { aggregateMonthlyDailyMatrix } from '@/lib/monthly/dailyMatrix'
import { formatMonthIndonesian, getCurrentYearMonth, getMonthDateRange } from '@/lib/monthly/dateUtils'
import type { MonthlyItemUsage } from '@/lib/monthly/types'
import { useMonthlyRecap } from '@/queries/monthly'
import type { PageId } from '@/types/navigation'

interface MonthlyPageProps {
  canEditLimits?: boolean
  onNavigate?: (page: PageId) => void
}

type MonthlyPageTab = MonthlyTab | 'rekap'

const TABS: { value: MonthlyPageTab; label: string }[] = [
  { value: 'rekap', label: 'Rekap (1–akhir bulan)' },
  { value: 'ringkasan', label: 'Ringkasan' },
  { value: 'sold', label: 'Terjual' },
  { value: 'kalibrasi', label: 'Kalibrasi' },
  { value: 'hpp', label: 'Total pemakaian (HPP)' },
]

function isNearLimit(item: MonthlyItemUsage): boolean {
  return (
    item.status === 'WARNING' ||
    item.status === 'OVER_LIMIT' ||
    (item.percentageOfLimit !== null && item.percentageOfLimit >= 80)
  )
}

export function MonthlyPage({ canEditLimits = false, onNavigate }: MonthlyPageProps) {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'ADMIN'
  const currentMonth = getCurrentYearMonth()
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth)
  const [editingItem, setEditingItem] = useState<MonthlyItemUsage | null>(null)
  const [activeTab, setActiveTab] = useState<MonthlyPageTab>('rekap')
  const [exporting, setExporting] = useState(false)
  const exportLock = useRef(false)
  const { items, dailyMatrix, summary, isLoading, error, reload } = useMonthlyRecap(selectedMonth)
  const warningItems = useMemo(() => items.filter(isNearLimit), [items])

  async function handleExportExcel() {
    if (isAdmin) {
      await downloadWorkbook(
        `rekap-bulanan-${selectedMonth}`,
        buildDailyMonthlyExportSheets(dailyMatrix, { items }),
      )
      return
    }
    const range = getMonthDateRange(selectedMonth)
    const [itemsRes, linesRes] = await Promise.all([
      fetchMonthlyItemsWithMeta(),
      fetchMonthlyShiftLines(range.startDate, range.endDateExclusive, {
        inchargeId: profile?.id,
      }),
    ])
    if (itemsRes.error || !itemsRes.data || linesRes.error || !linesRes.data) {
      toast.error(itemsRes.error || linesRes.error || 'Gagal memuat laporan shift Anda.')
      return
    }
    const ownMatrix = aggregateMonthlyDailyMatrix(itemsRes.data, linesRes.data, selectedMonth)
    await downloadWorkbook(
      `daily-report-${selectedMonth}`,
      buildDailyMonthlyExportSheets(ownMatrix, { ownerName: profile?.fullName || 'Barista' }),
    )
  }

  async function handleUnifiedExport(format: 'xlsx' | 'csv') {
    if (exportLock.current) return
    exportLock.current = true
    setExporting(true)
    try {
      if (format === 'xlsx') {
        await handleExportExcel()
      } else {
        const tables = [buildMonthlyDailyMatrixTable(dailyMatrix), buildMonthlyTable(items)]
        downloadCsv(`rekap-bulanan-${selectedMonth}.csv`, tablesToCsv(tables))
      }
    } catch {
      toast.error('Gagal membuat file ekspor. Coba lagi.')
    } finally {
      exportLock.current = false
      setExporting(false)
    }
  }

  const exportDisabled = isLoading || items.length === 0 || exporting

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Rekap {formatMonthIndonesian(selectedMonth)}</h2>
          <p className="text-sm text-muted-foreground">Pemakaian bahan dari laporan shift dibanding batas bulanan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthlyMonthPicker value={selectedMonth} onChange={setSelectedMonth} disabled={isLoading} />
          <Button
            type="button"
            variant={selectedMonth === currentMonth ? 'secondary' : 'outline'}
            className="h-11 md:h-9"
            disabled={isLoading || selectedMonth === currentMonth}
            onClick={() => setSelectedMonth(currentMonth)}
          >
            Bulan Ini
          </Button>
          {isAdmin ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 md:h-9"
                  disabled={exportDisabled}
                  aria-busy={exporting}
                >
                  {exporting ? <Loader2 className="animate-spin" /> : <Download />}
                  {exporting ? 'Ekspor…' : 'Ekspor'}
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
          ) : (
            <Button
              type="button"
              variant="outline"
              className="h-11 md:h-9"
              disabled={exportDisabled}
              aria-busy={exporting}
              onClick={() => void handleUnifiedExport('xlsx')}
            >
              {exporting ? <Loader2 className="animate-spin" /> : <Download />}
              {exporting ? 'Menyiapkan…' : 'Ekspor Excel'}
            </Button>
          )}
        </div>
      </div>

      {error && <ErrorState title="Rekap bulanan gagal dimuat" message={error} onRetry={reload} />}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        items.length > 0 && <MonthlySummaryCards summary={summary} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Pemakaian bahan baku</CardTitle>
          <CardDescription>
            {!isLoading && items.length > 0
              ? `${items.length} bahan tercatat pada ${formatMonthIndonesian(selectedMonth)} · total pemakaian dari laporan shift bulan ini`
              : 'Total pemakaian dari laporan shift bulan ini'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as MonthlyPageTab)}>
            <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
              {TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value} className="px-3">
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {isLoading ? (
            <Skeleton className="h-80 w-full rounded-lg" />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada data pemakaian bulan ini"
              description="Belum ada laporan shift yang tercatat untuk bulan yang dipilih."
              actionLabel="Buka Laporan Shift"
              onAction={() => onNavigate?.('shift')}
            />
          ) : activeTab === 'rekap' ? (
            <MonthlyDailyRecapTable matrix={dailyMatrix} />
          ) : (
            <MonthlyUsageTable items={items} tab={activeTab} onEdit={canEditLimits ? setEditingItem : undefined} />
          )}
        </CardContent>
      </Card>

      {!isLoading && <MonthlyLimitWatchCard items={warningItems} />}

      {canEditLimits && editingItem && (
        <MonthlyEditModal
          key={editingItem.itemId}
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={reload}
        />
      )}
    </div>
  )
}
