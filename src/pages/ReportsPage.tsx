import { useState } from 'react'

import { ExportMenu } from '@/components/common/ExportMenu'
import { FinanceSummaryCards } from '@/components/finance/FinanceSummaryCards'
import { fieldInputClass } from '@/components/finance/formParts'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { buildFinanceTables } from '@/lib/export/tables'
import { EMPTY_HPP_ERROR } from '@/lib/finance/api'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useMonthCloseQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

export function ReportsPage() {
  const [yearMonth, setYearMonth] = useState(currentJakartaYearMonth)
  const monthLabel = formatMonthIndonesian(yearMonth)
  const monthClose = useMonthCloseQuery(yearMonth)
  const pnl = monthClose.data?.pnl
  const isLoading = monthClose.isPending
  const errorText = monthClose.error ? errorMessage(monthClose.error) : null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex items-center gap-2">
        <Label htmlFor="reports-month">Periode</Label>
        <Input
          id="reports-month"
          type="month"
          value={yearMonth}
          onChange={(e) => e.target.value && setYearMonth(e.target.value)}
          className={`w-44 ${fieldInputClass}`}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Ringkasan {monthLabel}</CardTitle>
          <CardDescription>
            Rekap laba rugi, HPP aktual, dan rincian konsumsi bahan. Ekspor ke Excel atau CSV untuk arsip atau akuntan.
          </CardDescription>
          <CardAction>
            <ExportMenu
              label="Ekspor laporan"
              filename={`laporan-keuangan-${yearMonth}`}
              getTables={() => (pnl ? buildFinanceTables(pnl, monthLabel) : [])}
              disabled={!pnl || isLoading}
              className="h-9"
            />
          </CardAction>
        </CardHeader>
      </Card>

      {!isLoading && !pnl && errorText === EMPTY_HPP_ERROR && (
        <EmptyState
          title="Belum ada data keuangan bulan ini"
          description={`Belum ada konsumsi bahan atau omzet tercatat untuk ${monthLabel || 'bulan ini'}.`}
        />
      )}

      {!isLoading && !pnl && errorText && errorText !== EMPTY_HPP_ERROR && (
        <ErrorState
          title="Ringkasan gagal dimuat"
          message={errorText}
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
