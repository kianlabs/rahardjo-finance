import { Download } from 'lucide-react'
import { Card } from '../components/common/Card'
import { downloadCsv, exportFinanceSummaryCsv } from '../lib/export/csv'
import { buttonClass, currentYearMonth } from '../lib/finance/presentation'
import { FinanceSummary, FormError } from '../lib/finance/ui'
import { useMonthClose } from '../lib/finance/useMonthClose'
import { formatMonthIndonesian } from '../lib/monthly/dateUtils'

export function ReportsPage() {
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const { data, error, isLoading } = useMonthClose(yearMonth)

  const handleExport = () => {
    if (!data?.pnl) return
    const csvContent = exportFinanceSummaryCsv(data.pnl, { monthLabel, yearMonth })
    downloadCsv(`laporan-keuangan-${yearMonth}.csv`, csvContent)
  }

  return (
    <div className="space-y-6">
      <Card title="Ringkasan bulan ini" subtitle={monthLabel}>
        {isLoading && <p className="text-xs text-coffee-600">Memuat ringkasan...</p>}
        <FormError message={error} />
        {data && <FinanceSummary pnl={data.pnl} monthLabel={monthLabel} />}
      </Card>
      <Card title="Ekspor" subtitle="Unduh berkas laporan dalam format CSV">
        <div className="space-y-3">
          <p className="text-xs text-coffee-700">
            Unduh data rekapitulasi laba rugi, HPP aktual, serta rincian konsumsi bahan baku untuk bulan {monthLabel}.
          </p>
          <div>
            <button
              type="button"
              onClick={handleExport}
              disabled={!data || isLoading}
              className={buttonClass}
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Laporan Keuangan (CSV)</span>
            </button>
          </div>
        </div>
      </Card>
    </div>
  )
}
