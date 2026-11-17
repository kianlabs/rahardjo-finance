import { Card } from '../components/common/Card'
import { currentYearMonth } from '../lib/finance/presentation'
import { FinanceSummary, FormError } from '../lib/finance/ui'
import { useMonthClose } from '../lib/finance/useMonthClose'
import { formatMonthIndonesian } from '../lib/monthly/dateUtils'

export function ReportsPage() {
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const { data, error, isLoading } = useMonthClose(yearMonth)

  return (
    <div className="space-y-6">
      <Card title="Ringkasan bulan ini" subtitle={monthLabel}>
        {isLoading && <p className="text-xs text-coffee-600">Memuat ringkasan...</p>}
        <FormError message={error} />
        {data && <FinanceSummary pnl={data.pnl} monthLabel={monthLabel} />}
      </Card>
      <Card title="Ekspor" subtitle="Berkas laporan belum dibuat pada slice ini">
        <p className="text-xs text-coffee-700">Ekspor CSV belum termasuk slice ini.</p>
      </Card>
    </div>
  )
}
