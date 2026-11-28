import { useState } from 'react'

import type { PnlView } from '@/lib/finance/calc'
import { groupMonthExpenses, otherExpenseLines, type HppMode } from '@/lib/finance/pnlStatement'
import { useExpensesQuery } from '@/queries/finance'
import { HppComparisonCard } from './HppComparisonCard'
import { PnlBreakdownCard } from './PnlBreakdownCard'
import { PnlKpiRow } from './PnlKpiRow'
import { PnlStatementCard } from './PnlStatementCard'
import { RevenueTrendCard } from './RevenueTrendCard'

interface FinancePnlSectionProps {
  pnl: PnlView
  yearMonth: string
  monthLabel: string
}

/** Laba Rugi: KPI, statement table, breakdown chart, HPP comparison and 6-month trend. */
export function FinancePnlSection({ pnl, yearMonth, monthLabel }: FinancePnlSectionProps) {
  const [mode, setMode] = useState<HppMode>('actual')
  const expenses = useExpensesQuery()
  const breakdown = expenses.data ? groupMonthExpenses(expenses.data, yearMonth) : []
  const expenseLines = otherExpenseLines(breakdown, pnl.otherExpenses)

  return (
    <>
      <PnlKpiRow pnl={pnl} />
      <div className="grid gap-4 md:gap-6 xl:grid-cols-5">
        <PnlStatementCard
          className="xl:col-span-3"
          pnl={pnl}
          monthLabel={monthLabel}
          mode={mode}
          onModeChange={setMode}
          expenseLines={expenseLines}
        />
        <PnlBreakdownCard className="xl:col-span-2" pnl={pnl} monthLabel={monthLabel} />
      </div>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <HppComparisonCard pnl={pnl} monthLabel={monthLabel} />
        <RevenueTrendCard yearMonth={yearMonth} />
      </div>
    </>
  )
}
