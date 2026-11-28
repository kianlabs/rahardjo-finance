export interface HppItemView {
  itemId: string
  itemName: string
  consumedBaseQty: number
  weightedAverageCost: number | null
  actualHpp: number | null
}

export type HppStatus = 'empty' | 'missing_cost' | 'ready'

export const TAX_EXPENSE_CATEGORY_NAME = 'Pajak'

export function isTaxExpenseCategory(categoryName: string | null | undefined): boolean {
  return (categoryName ?? '').trim().toLowerCase() === TAX_EXPENSE_CATEGORY_NAME.toLowerCase()
}

export interface PnlView {
  recordedRevenue: number
  comparison40: number
  items: HppItemView[]
  hppStatus: HppStatus
  missingItemIds: string[]
  actualHpp: number | null
  grossProfit: number | null
  incentiveRate: number | null
  incentive: number | null
  /** Pajak manual dari Rekapan Keuangan (baris expenses kategori 'Pajak'). 0 jika tidak ada input. */
  tax: number
  profitAfterIncentiveAndTax: number | null
  otherExpenses: number
}

/** Rounds a monetary amount to 2 decimal places without IEEE-754 drift. */
export function roundMoney(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

/**
 * Laba bersih: laba kotor − biaya operasional − insentif − pajak.
 * `afterIncentiveAndTax` is laba kotor − insentif − pajak. Null while any part is unknown.
 * The only place this formula lives (Laba Rugi, Laporan and exports all call it).
 */
export function netProfit(afterIncentiveAndTax: number | null, operatingExpenses: number): number | null {
  return afterIncentiveAndTax === null ? null : roundMoney(afterIncentiveAndTax - operatingExpenses)
}
export function pnlNetProfit(pnl: Pick<PnlView, 'profitAfterIncentiveAndTax' | 'otherExpenses'>): number | null {
  return netProfit(pnl.profitAfterIncentiveAndTax, pnl.otherExpenses)
}
export function budgetRemaining(plannedAmount: number, actualAmount: number): number {
  return plannedAmount - actualAmount
}

export function sumAmounts(amounts: number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0)
}

export function lineAmount(quantity: number, unitPrice: number): number {
  return quantity * unitPrice
}

export function purchaseSettlement(lineTotal: number, paidTotal: number): {
  outstanding: number
  overpaid: number
} {
  const gap = lineTotal - paidTotal
  if (gap >= 0) {
    return { outstanding: gap, overpaid: 0 }
  }
  return { outstanding: 0, overpaid: -gap }
}

export function buildPnlView(input: {
  recordedRevenue: number
  comparison40: number
  items: HppItemView[]
  incentiveRate: number | null
  tax?: number
  otherExpenses: number
}): PnlView {
  const missingItemIds = input.items
    .filter((item) => item.weightedAverageCost === null || item.actualHpp === null)
    .map((item) => item.itemId)

  let hppStatus: HppStatus = 'ready'
  let actualHpp: number | null = null
  if (input.items.length === 0) {
    hppStatus = 'empty'
  } else if (missingItemIds.length > 0) {
    hppStatus = 'missing_cost'
  } else {
    actualHpp = roundMoney(input.items.reduce((total, item) => total + (item.actualHpp ?? 0), 0))
  }

  const grossProfit = actualHpp === null ? null : roundMoney(input.recordedRevenue - actualHpp)
  const incentive =
    grossProfit === null || input.incentiveRate === null ? null : roundMoney(grossProfit * input.incentiveRate)
  const tax = roundMoney(input.tax ?? 0)
  const profitAfterIncentiveAndTax =
    grossProfit === null || incentive === null ? null : roundMoney(grossProfit - incentive - tax)

  return {
    recordedRevenue: input.recordedRevenue,
    comparison40: input.comparison40,
    items: input.items,
    hppStatus,
    missingItemIds,
    actualHpp,
    grossProfit,
    incentiveRate: input.incentiveRate,
    incentive,
    tax,
    profitAfterIncentiveAndTax,
    otherExpenses: input.otherExpenses,
  }
}
