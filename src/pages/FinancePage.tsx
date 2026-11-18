import { useState } from 'react'
import { Download, Settings2 } from 'lucide-react'

import { FinanceHppSection } from '@/components/finance/FinanceHppSection'
import { FinancePnlSection } from '@/components/finance/FinancePnlSection'
import { HppStatusAlert } from '@/components/finance/HppStatusAlert'
import { RateSettingsDialog } from '@/components/finance/RateSettingsDialog'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { downloadCsv, exportFinanceSummaryCsv } from '@/lib/export/csv'
import { currentYearMonth } from '@/lib/finance/presentation'
import { financeViewSections, type FinanceView } from '@/lib/finance/view'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useMonthCloseQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'
import type { PageId } from '@/types/navigation'

const EMPTY_HPP_ERROR = 'HPP tidak mengembalikan ringkasan bulan ini.'

interface FinancePageProps {
  onNavigate?: (page: PageId) => void
  view?: FinanceView
}

export function FinancePage({ onNavigate, view = 'pnl' }: FinancePageProps) {
  const sections = financeViewSections(view)
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const monthClose = useMonthCloseQuery(yearMonth)
  const invalidateFinance = useInvalidateFinance()
  const [showSettings, setShowSettings] = useState(false)

  const pnl = monthClose.data?.pnl ?? null
  const error = monthClose.error ? errorMessage(monthClose.error) : null
  const isLoading = monthClose.isPending

  function handleExportCsv() {
    if (!pnl) return
    const csvContent = exportFinanceSummaryCsv(pnl, { monthLabel, yearMonth })
    downloadCsv(`laporan-keuangan-${yearMonth}.csv`, csvContent)
  }

  return (
    <div className="grid gap-4 md:gap-6">
      {sections.showToolbar && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={handleExportCsv} disabled={!pnl || isLoading}>
            <Download />
            Ekspor laporan
          </Button>
          <Button type="button" variant="outline" onClick={() => setShowSettings(true)}>
            <Settings2 />
            Atur tarif
          </Button>
        </div>
      )}

      {isLoading && (
        <div className="grid gap-4 md:gap-6">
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
    </div>
  )
}
