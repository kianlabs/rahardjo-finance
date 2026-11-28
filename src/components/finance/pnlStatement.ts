import type { ExpenseRow } from '@/lib/finance/api'
import { isTaxExpenseCategory, roundMoney, type PnlView } from '@/lib/finance/calc'
import { getMonthDateRange } from '@/lib/monthly/dateUtils'

export type HppMode = 'actual' | 'scenario'

export interface PnlStatement {
  revenue: number
  hpp: number | null
  grossProfit: number | null
  incentiveRate: number | null
  incentive: number | null
  /** Pajak manual dari Rekapan Keuangan (baris expenses kategori 'Pajak'). */
  tax: number
  /** Laba kotor − insentif − pajak. Pengeluaran lain tidak dipotong. */
  afterIncentiveAndTax: number | null
}

/**
 * Figures for the Laba Rugi statement. Actual mode uses the month-close numbers as-is;
 * scenario mode only swaps HPP for the 40% comparison (simulation, not real HPP).
 */
export function buildPnlStatement(pnl: PnlView, mode: HppMode): PnlStatement {
  const revenue = pnl.recordedRevenue
  if (mode === 'actual') {
    return {
      revenue,
      hpp: pnl.actualHpp,
      grossProfit: pnl.grossProfit,
      incentiveRate: pnl.incentiveRate,
      incentive: pnl.incentive,
      tax: pnl.tax,
      afterIncentiveAndTax: pnl.profitAfterIncentiveAndTax,
    }
  }
  const hpp = Math.round(revenue * 0.4)
  const grossProfit = revenue - hpp
  const incentive = pnl.incentiveRate === null ? null : Math.round(grossProfit * pnl.incentiveRate)
  const tax = pnl.tax
  return {
    revenue,
    hpp,
    grossProfit,
    incentiveRate: pnl.incentiveRate,
    incentive,
    tax,
    afterIncentiveAndTax: incentive === null ? null : roundMoney(grossProfit - incentive - tax),
  }
}


export interface ExpenseLine {
  label: string
  total: number
}

/**
 * Pengeluaran lain per kategori for the month (mengecualikan kategori 'Pajak'
 * karena Pajak ditampilkan pada baris terpisah). Falls back to the month-close total
 * when the per-category breakdown is unavailable (same source table).
 */
/** Sum of expenses per category inside the month (excluding 'Pajak'), largest first. */
export function groupMonthExpenses(expenses: ExpenseRow[], yearMonth: string): ExpenseLine[] {
  let range: { startDate: string; endDateExclusive: string }
  try {
    range = getMonthDateRange(yearMonth)
  } catch {
    return []
  }
  const grouped = new Map<string, number>()
  for (const expense of expenses) {
    if (expense.expenseDate < range.startDate || expense.expenseDate >= range.endDateExclusive) continue
    if (isTaxExpenseCategory(expense.categoryName)) continue
    grouped.set(expense.categoryName, (grouped.get(expense.categoryName) ?? 0) + expense.amount)
  }
  return [...grouped.entries()].map(([label, total]) => ({ label, total })).sort((a, b) => b.total - a.total)
}

export function otherExpenseLines(breakdown: ExpenseLine[], otherExpensesTotal: number): ExpenseLine[] {
  if (breakdown.length > 0) return breakdown
  if (otherExpensesTotal > 0) return [{ label: 'Biaya operasional tercatat', total: otherExpensesTotal }]
  return []
}
