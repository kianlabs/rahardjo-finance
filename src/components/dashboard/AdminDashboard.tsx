import { Banknote, ClipboardCheck, Package, Percent, TrendingDown, TrendingUp } from 'lucide-react'

import { FormulaTooltip } from '@/components/common/FormulaTooltip'
import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { BudgetVsActualCard } from '@/components/finance/BudgetVsActualCard'
import { ExpenseCategoryCard } from '@/components/finance/ExpenseCategoryCard'
import { HppComparisonCard } from '@/components/finance/HppComparisonCard'
import { PnlBreakdownCard } from '@/components/finance/PnlBreakdownCard'
import { RevenueTrendCard } from '@/components/finance/RevenueTrendCard'
import type { DashboardModel } from '@/lib/dashboard/summary'
import { getCurrentYearMonth } from '@/lib/monthly/dateUtils'
import { useMonthCloseQuery } from '@/queries/finance'
import type { PageId } from '@/types/navigation'
import { OnboardingChecklistCard } from './OnboardingChecklistCard'
import { StockStatusCard } from './StockStatusCard'
import { TodayShiftsCard } from './TodayShiftsCard'
import { WorkQueueCard } from './WorkQueueCard'
import { buildWorkQueue, compareRevenue } from './workQueue'

interface AdminDashboardProps {
  model: DashboardModel
  onNavigate?: (page: PageId) => void
}

function MoneyOrPending({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) {
    return <span className="text-base font-medium text-muted-foreground">Belum dihitung</span>
  }
  return <Money value={value} />
}

export function AdminDashboard({ model, onNavigate }: AdminDashboardProps) {
  const yearMonth = getCurrentYearMonth()
  const monthClose = useMonthCloseQuery(yearMonth)
  const pnl = monthClose.data?.pnl
  const comparison = compareRevenue(model)
  const attention = model.stock.needRestockCount + model.stock.outOfStockCount
  const submitted = model.todayShifts.filter((s) => s.status === 'SUBMITTED' || s.status === 'LOCKED').length
  const CompareIcon = comparison?.tone === 'bad' ? TrendingDown : TrendingUp

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <OnboardingChecklistCard
        model={model}
        pnl={pnl}
        isLoadingPnl={monthClose.isLoading}
        onNavigate={onNavigate}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={`Pendapatan ${model.monthLabel}`}
          value={<Money value={model.revenue} />}
          icon={Banknote}
          tone={comparison?.tone === 'bad' ? 'bad' : comparison?.tone === 'good' ? 'good' : 'neutral'}
          hint={comparison && <span className="inline-flex items-center gap-1"><CompareIcon className="size-3" />{comparison.text}</span>}
        />
        <KpiCard
          label="HPP aktual"
          value={monthClose.isLoading ? '…' : <MoneyOrPending value={pnl?.actualHpp} />}
          icon={Percent}
          hint={
            <span className="inline-flex items-center gap-1">
              <span>Weighted average dari konsumsi bulan ini</span>
              <FormulaTooltip
                title="HPP Aktual (WAC)"
                formula="Σ (Konsumsi bahan × Biaya rata-rata tertimbang)"
                description="Weighted Average Cost dari Penerimaan Barang POSTED dan Belanja Bulanan."
              />
            </span>
          }
        />
        <KpiCard
          label="Stok perlu perhatian"
          value={attention.toLocaleString('id-ID')}
          icon={Package}
          tone={model.stock.outOfStockCount > 0 ? 'bad' : attention > 0 ? 'warn' : 'good'}
          hint={`${model.stock.outOfStockCount} habis · ${model.stock.needRestockCount} perlu restock dari ${model.stock.totalItems} item`}
        />
        <KpiCard
          label="Laporan shift hari ini"
          value={`${submitted} / 2`}
          icon={ClipboardCheck}
          tone={submitted === 2 ? 'good' : 'neutral'}
          hint="Shift yang sudah disubmit"
        />
      </div>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
        <RevenueTrendCard yearMonth={yearMonth} className="xl:col-span-2" />
        <HppComparisonCard pnl={pnl} monthLabel={model.monthLabel} isLoading={monthClose.isLoading} />
      </div>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-2">
        <PnlBreakdownCard pnl={pnl} monthLabel={model.monthLabel} isLoading={monthClose.isLoading} />
        <WorkQueueCard items={buildWorkQueue(model, true)} onNavigate={onNavigate} />
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <ExpenseCategoryCard yearMonth={yearMonth} monthLabel={model.monthLabel} />
        <BudgetVsActualCard yearMonth={yearMonth} monthLabel={model.monthLabel} />
        <StockStatusCard stock={model.stock} />
      </div>

      <TodayShiftsCard shifts={model.todayShifts} onNavigate={onNavigate} />
    </div>
  )
}
