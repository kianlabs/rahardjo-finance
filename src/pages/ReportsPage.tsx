import { Download } from 'lucide-react'

import { FinanceSummaryCards } from '@/components/finance/FinanceSummaryCards'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { downloadCsv, exportFinanceSummaryCsv } from '@/lib/export/csv'
import { currentYearMonth } from '@/lib/finance/presentation'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useMonthCloseQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

export function ReportsPage() {
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const monthClose = useMonthCloseQuery(yearMonth)
  const pnl = monthClose.data?.pnl
  const isLoading = monthClose.isPending

  const handleExport = () => {
    if (!pnl) return
    const csvContent = exportFinanceSummaryCsv(pnl, { monthLabel, yearMonth })
    downloadCsv(`laporan-keuangan-${yearMonth}.csv`, csvContent)
  }

  return (
    <div className="grid gap-4 md:gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Ringkasan {monthLabel}</CardTitle>
          <CardDescription>
            Rekap laba rugi, HPP aktual, dan rincian konsumsi bahan. Unduh sebagai CSV untuk arsip atau akuntan.
          </CardDescription>
          <CardAction>
            <Button type="button" onClick={handleExport} disabled={!pnl || isLoading}>
              <Download />
              Unduh CSV
            </Button>
          </CardAction>
        </CardHeader>
      </Card>

      {monthClose.error && (
        <ErrorState
          title="Ringkasan gagal dimuat"
          message={errorMessage(monthClose.error)}
          onRetry={() => void monthClose.refetch()}
        />
      )}

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-32 rounded-xl" />
          ))}
        </div>
      )}

      {pnl && <FinanceSummaryCards pnl={pnl} monthLabel={monthLabel} />}
    </div>
  )
}
