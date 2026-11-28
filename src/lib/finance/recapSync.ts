import {
  aggregateMonthlyFinancialRecaps,
  type DailyFinancialRecapRow,
  type RecapExpenseComponents,
} from './financialRecap'
import { calculateNettIncome } from './revenue'

export const RECAP_EXPENSE_CATEGORY_MAP = [
  { field: 'expenseOperasional', categoryName: 'Operasional' },
  { field: 'expenseListrikAir', categoryName: 'Listrik/Air' },
  { field: 'expenseWifi', categoryName: 'Wifi' },
  { field: 'expensePajak', categoryName: 'Pajak' },
  { field: 'expenseIuran', categoryName: 'Iuran' },
  { field: 'expenseGaji', categoryName: 'Gaji' },
  { field: 'expenseSewa', categoryName: 'Sewa' },
] as const satisfies ReadonlyArray<{
  field: keyof RecapExpenseComponents
  categoryName: string
}>

export type RecapExpenseCategoryName = (typeof RECAP_EXPENSE_CATEGORY_MAP)[number]['categoryName']

export interface DerivedMonthlyRevenue {
  periodMonth: string
  omzetMoka: number
  tax: number
  gofood: number
  shopeeFood: number
  nettIncome: number
  notes: string
}

export interface DerivedMonthlyExpense {
  periodMonth: string
  expenseDate: string
  categoryName: RecapExpenseCategoryName
  amount: number
  paymentReference: string
  notes: string
}

export interface DerivedMonthSyncSnapshot {
  periodMonth: string
  revenue: DerivedMonthlyRevenue | null
  expenses: DerivedMonthlyExpense[]
  totalExpenses: number
}

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100) / 100
}

/**
 * Menurunkan record `monthly_revenues` dari data harian `daily_financial_recaps`.
 * Satu baris per bulan (YYYY-MM) yang memiliki minimal satu input harian.
 * Rumus Nett Income = Omzet Moka - Tax + GoFood + Shopee Food.
 */
export function deriveMonthlyRevenuesFromRecaps(
  dailyRows: DailyFinancialRecapRow[],
): DerivedMonthlyRevenue[] {
  const summaries = aggregateMonthlyFinancialRecaps(dailyRows)
  return summaries.map((summary) => ({
    periodMonth: summary.periodMonth,
    omzetMoka: summary.omzetMoka,
    tax: summary.tax,
    gofood: summary.gofood,
    shopeeFood: summary.shopeeFood,
    nettIncome: calculateNettIncome({
      omzetMoka: summary.omzetMoka,
      tax: summary.tax,
      gofood: summary.gofood,
      shopeeFood: summary.shopeeFood,
    }),
    notes: 'Otomatis dari Rekapan Keuangan',
  }))
}

/**
 * Menurunkan baris `expenses` bulanan per kategori dari `daily_financial_recaps`.
 * Mematuhi CHECK (expenses.amount > 0): kategori dengan total 0 TIDAK dibuatkan baris.
 */
export function deriveMonthlyExpensesFromRecaps(
  dailyRows: DailyFinancialRecapRow[],
): DerivedMonthlyExpense[] {
  const summaries = aggregateMonthlyFinancialRecaps(dailyRows)
  const derived: DerivedMonthlyExpense[] = []

  for (const summary of summaries) {
    const expenseDate = `${summary.periodMonth}-01`
    const paymentReference = `REKAP-${summary.periodMonth}`
    const notes = `Otomatis dari Rekapan Keuangan (${summary.periodMonth})`

    for (const { field, categoryName } of RECAP_EXPENSE_CATEGORY_MAP) {
      const amount = round2(summary[field])
      if (amount > 0) {
        derived.push({
          periodMonth: summary.periodMonth,
          expenseDate,
          categoryName,
          amount,
          paymentReference,
          notes,
        })
      }
    }
  }

  return derived
}

/**
 * Mengambil snapshot turunan `monthly_revenues` dan `expenses` untuk satu bulan (YYYY-MM).
 * Bulan tanpa input harian menghasilkan `revenue: null`, `expenses: []`, `totalExpenses: 0`.
 */
export function deriveMonthSyncSnapshot(
  dailyRows: DailyFinancialRecapRow[],
  yearMonth: string,
): DerivedMonthSyncSnapshot {
  const monthRows = dailyRows.filter((row) => row.periodMonth === yearMonth)
  if (monthRows.length === 0) {
    return {
      periodMonth: yearMonth,
      revenue: null,
      expenses: [],
      totalExpenses: 0,
    }
  }

  const revenue = deriveMonthlyRevenuesFromRecaps(monthRows)[0] ?? null
  const expenses = deriveMonthlyExpensesFromRecaps(monthRows)
  const totalExpenses = round2(expenses.reduce((sum, item) => sum + item.amount, 0))

  return {
    periodMonth: yearMonth,
    revenue,
    expenses,
    totalExpenses,
  }
}
