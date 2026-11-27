import type { ReactNode } from 'react'

import { Money } from '@/components/common/Money'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { netProfit } from '@/lib/finance/calc'
import { formatPercentFromRate } from '@/lib/finance/money'
import { cn } from '@/lib/utils'
import { MoneyOrPending } from './formParts'
import { type ExpenseLine, type HppMode, type PnlStatement } from './pnlStatement'

interface PnlStatementTableProps {
  statement: PnlStatement
  mode: HppMode
  expenseLines: ExpenseLine[]
}

function SectionRow({ children }: { children: ReactNode }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={2} className="pt-5 pb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {children}
      </TableCell>
    </TableRow>
  )
}

function LineRow({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: 'subtotal' | 'total' }) {
  return (
    <TableRow
      className={cn(
        tone === 'subtotal' && 'bg-muted/50 font-medium hover:bg-muted/50',
        tone === 'total' && 'bg-primary font-semibold text-primary-foreground hover:bg-primary',
      )}
    >
      <TableCell className={cn('whitespace-normal', !tone && 'pl-6')}>{label}</TableCell>
      <TableCell className={cn('text-right num', tone === 'total' && 'text-base [&_span]:text-primary-foreground')}>
        {value}
      </TableCell>
    </TableRow>
  )
}

function rateLabel(prefix: string, rate: number | null) {
  return `${prefix} ${rate === null ? '(tarif belum diatur)' : formatPercentFromRate(rate)} dari laba kotor`
}

export function PnlStatementTable({ statement, mode, expenseLines }: PnlStatementTableProps) {
  const expenseTotal = expenseLines.reduce((sum, line) => sum + line.total, 0)
  const net = netProfit(statement.afterIncentiveAndTax, expenseTotal)

  return (
    <Table>
      <TableBody>
        <SectionRow>Pendapatan dan HPP</SectionRow>
        <LineRow label="Pendapatan kotor (Nett Income)" value={<Money value={statement.revenue} />} />
        <LineRow
          label={mode === 'actual' ? 'HPP aktual (weighted average)' : 'HPP skenario 40% dari pendapatan kotor'}
          value={<MoneyOrPending value={statement.hpp} negative />}
        />
        <LineRow label="Laba kotor" value={<MoneyOrPending value={statement.grossProfit} />} tone="subtotal" />

        <SectionRow>Biaya operasional</SectionRow>
        {expenseLines.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={2} className="pl-6 text-muted-foreground">
              Belum ada pengeluaran tercatat bulan ini.
            </TableCell>
          </TableRow>
        ) : (
          expenseLines.map((line) => (
            <LineRow key={line.label} label={line.label} value={<MoneyOrPending value={line.total} negative />} />
          ))
        )}
        <LineRow label="Total biaya operasional" value={<MoneyOrPending value={expenseTotal} negative />} tone="subtotal" />

        <SectionRow>Insentif dan pajak</SectionRow>
        <LineRow label={rateLabel('Insentif', statement.incentiveRate)} value={<MoneyOrPending value={statement.incentive} negative />} />
        <LineRow label={rateLabel('Pajak', statement.taxRate)} value={<MoneyOrPending value={statement.tax} negative />} />

        <LineRow label="Laba bersih" value={<MoneyOrPending value={net} />} tone="total" />
      </TableBody>
    </Table>
  )
}
