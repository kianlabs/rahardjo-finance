import { useEffect, useMemo, useState } from 'react'
import { ExportMenu } from '@/components/common/ExportMenu'
import { DailyDatePicker } from '@/components/daily/DailyDatePicker'
import { DailyDraftAlert } from '@/components/daily/DailyDraftAlert'
import { DailyItemTable } from '@/components/daily/DailyItemTable'
import { DailyRevenueCard } from '@/components/daily/DailyRevenueCard'
import { DailyShiftNotesCard } from '@/components/daily/DailyShiftNotesCard'
import { DailySummaryKpis } from '@/components/daily/DailySummaryKpis'
import { computeDailyTotals } from '@/components/daily/dailyTotals'
import { DailyUsageCompositionCard } from '@/components/daily/DailyUsageCompositionCard'
import { ShiftStatusCard } from '@/components/daily/ShiftStatusCard'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { getTodayDateString, type DailyReportAggregate } from '@/lib/daily/aggregate'
import type { DailyRevenueSummary } from '@/lib/daily/revenue'
import { fetchDailyReportData } from '@/lib/data/dailyReport'
import { buildDailyTables } from '@/lib/export/tables'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'

interface DailyReportPageProps {
  showRevenue: boolean
}

function DailyReportSkeleton() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6" aria-busy="true" aria-label="Memuat rekap harian">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-48 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-xl" />
    </div>
  )
}

export function DailyReportPage({ showRevenue }: DailyReportPageProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString)
  const [reportData, setReportData] = useState<DailyReportAggregate | null>(null)
  const [revenue, setRevenue] = useState<DailyRevenueSummary | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState<number>(0)

  useEffect(() => {
    let isCancelled = false
    async function loadData() {
      setIsLoading(true)
      setErrorMessage(null)
      const res = await fetchDailyReportData(selectedDate, { includeRevenue: showRevenue })
      if (isCancelled) return
      if (!res.success) {
        setErrorMessage(res.error)
        setReportData(null)
        setRevenue(null)
      } else {
        setReportData(res.data)
        setRevenue(res.revenue)
      }
      setIsLoading(false)
    }
    void loadData()
    return () => {
      isCancelled = true
    }
  }, [selectedDate, showRevenue, reloadKey])

  const totals = useMemo(() => computeDailyTotals(reportData?.items ?? []), [reportData])
  const visibleRevenue = showRevenue ? revenue : null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Rekap {formatDateIndonesian(selectedDate)}</h2>
          <p className="text-sm text-muted-foreground">
            Gabungan Shift 1 dan Shift 2: serah terima stok meja bar dan pemakaian bahan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DailyDatePicker value={selectedDate} onChange={setSelectedDate} disabled={isLoading} />
          <ExportMenu
            filename={`laporan-harian-${selectedDate}`}
            getTables={() =>
              buildDailyTables(reportData?.items ?? [], { showRevenue, revenue: visibleRevenue })
            }
            disabled={isLoading || !reportData}
          />
        </div>
      </div>

      {errorMessage && (
        <ErrorState
          title="Rekap harian gagal dimuat"
          message={errorMessage}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      )}

      {isLoading && <DailyReportSkeleton />}

      {!isLoading && reportData && (
        <>
          <DailyDraftAlert draftShiftCodes={reportData.draftShiftCodes} />
          <DailySummaryKpis totals={totals} showRevenue={showRevenue} revenue={visibleRevenue} />
          <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
            {(['SHIFT_1', 'SHIFT_2'] as const).map((code) => (
              <ShiftStatusCard
                key={code}
                shiftCode={code}
                summary={reportData.shifts[code]}
                revenueSummary={visibleRevenue?.shifts.find((s) => s.shiftCode === code)}
                showRevenue={showRevenue}
              />
            ))}
            <DailyUsageCompositionCard totals={totals} />
          </div>
          <DailyItemTable items={reportData.items} />
          <div className={showRevenue ? 'grid gap-4 md:gap-6 lg:grid-cols-2' : 'grid'}>
            <DailyShiftNotesCard shifts={reportData.shifts} />
            <DailyRevenueCard showRevenue={showRevenue} revenue={visibleRevenue} />
          </div>
        </>
      )}
    </div>
  )
}
