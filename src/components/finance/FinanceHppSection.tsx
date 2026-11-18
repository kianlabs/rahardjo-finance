import type { PnlView } from '@/lib/finance/calc'
import { useMonthlyRecap } from '@/lib/monthly/useMonthlyRecap'
import type { PageId } from '@/types/navigation'
import { HppComparisonCard } from './HppComparisonCard'
import { HppItemsCard } from './HppItemsCard'
import { HppTopItemsCard } from './HppTopItemsCard'
import { UsageCompositionCard } from './UsageCompositionCard'

interface FinanceHppSectionProps {
  pnl: PnlView
  yearMonth: string
  monthLabel: string
  onNavigate?: (page: PageId) => void
}

/** HPP & Pemakaian: actual vs 40% comparison, usage composition, top items and per-item table. */
export function FinanceHppSection({ pnl, yearMonth, monthLabel, onNavigate }: FinanceHppSectionProps) {
  const { items, isLoading } = useMonthlyRecap(yearMonth)
  return (
    <>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <HppComparisonCard pnl={pnl} monthLabel={monthLabel} />
        <UsageCompositionCard
          items={items}
          actualHpp={pnl.actualHpp}
          monthLabel={monthLabel}
          isLoading={isLoading}
          onNavigate={onNavigate}
        />
      </div>
      <div className="grid gap-4 md:gap-6 xl:grid-cols-5">
        <HppTopItemsCard className="xl:col-span-2" pnl={pnl} monthLabel={monthLabel} />
        <HppItemsCard className="xl:col-span-3" pnl={pnl} />
      </div>
    </>
  )
}
