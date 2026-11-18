// Legacy presentation helpers. Finance pages now use src/components/finance/*;
// these stay exported (restyled with theme tokens) for any remaining caller.
import type { ReactNode } from 'react'

import { FinanceSummaryCards } from '@/components/finance/FinanceSummaryCards'
import { FormAlert } from '@/components/finance/formParts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/states'
import { formatMonthIndonesian } from '../monthly/dateUtils'
import type { PnlView } from './calc'
import { financeListEmpty, type FinanceListEmptyKey } from './gaps'
import { useMonthClose } from './useMonthClose'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-medium text-foreground">
      {label}
      <div className="font-normal">{children}</div>
    </label>
  )
}

export function FormError({ message }: { message: string | null }) {
  return <FormAlert message={message} />
}

export function EmptyList({ list }: { list: FinanceListEmptyKey }) {
  const state = financeListEmpty[list]
  return <EmptyState title={state.title} description={state.detail} />
}

export function FinanceSummary({
  pnl,
  monthLabel,
  scope = 'full',
}: {
  pnl: PnlView
  monthLabel: string
  scope?: 'full' | 'comparison'
}) {
  return <FinanceSummaryCards pnl={pnl} monthLabel={monthLabel} scope={scope} />
}

export function HppComparisonBlock({ yearMonth }: { yearMonth: string }) {
  const { data, error, isLoading } = useMonthClose(yearMonth)
  const monthLabel = formatMonthIndonesian(yearMonth)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Perbandingan HPP</CardTitle>
        <CardDescription>{monthLabel}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {isLoading && <Skeleton className="h-32 w-full" />}
        <FormError message={error} />
        {data && <FinanceSummary pnl={data.pnl} monthLabel={monthLabel} scope="comparison" />}
      </CardContent>
    </Card>
  )
}
