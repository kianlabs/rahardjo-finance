import { useState } from 'react'
import { Info, AlertCircle } from 'lucide-react'
import type { MonthlyItemUsage } from '../lib/monthly/types'
import { getCurrentYearMonth } from '../lib/monthly/dateUtils'
import { useMonthlyRecap } from '../lib/monthly/useMonthlyRecap'
import { MonthlyMonthPicker } from '../components/monthly/MonthlyMonthPicker'
import { MonthlySummaryCards } from '../components/monthly/MonthlySummaryCards'
import { MonthlyUsageTable } from '../components/monthly/MonthlyUsageTable'
import { MonthlyEditModal } from '../components/monthly/MonthlyEditModal'
import { HppComparisonBlock } from '../lib/finance/ui'

export function MonthlyPage({ canEditLimits = false }: { canEditLimits?: boolean }) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentYearMonth())
  const [editingItem, setEditingItem] = useState<MonthlyItemUsage | null>(null)
  const { items, summary, isLoading, error, reload } = useMonthlyRecap(selectedMonth)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-coffee-950">Rekapitulasi Pemakaian Bulanan</h1>
          <p className="text-xs text-coffee-700 mt-1">
            Monitoring pemakaian bahan baku operasional terhadap batas dan ambang toleransi.
          </p>
        </div>
        <MonthlyMonthPicker value={selectedMonth} onChange={setSelectedMonth} disabled={isLoading} />
      </div>

      <div className="flex items-center gap-2 rounded-lg bg-cream-100 p-3 text-xs text-coffee-800 border border-cream-200">
        <Info className="w-4 h-4 text-coffee-600 shrink-0" />
        <span>Hanya laporan shift berstatus SUBMITTED/LOCKED yang dihitung.</span>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-status-red border border-red-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <MonthlySummaryCards summary={summary} />

      {isLoading ? (
        <div className="py-12 text-center text-xs text-coffee-600 bg-cream-50 border border-cream-200 rounded-xl">
          Memuat data pemakaian bulanan...
        </div>
      ) : (
        <MonthlyUsageTable items={items} onEdit={canEditLimits ? (item) => setEditingItem(item) : undefined} />
      )}

      {canEditLimits && <HppComparisonBlock yearMonth={selectedMonth} />}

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
