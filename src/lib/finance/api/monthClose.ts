import { getMonthDateRange } from '../../monthly/dateUtils'
import { supabase } from '../../supabase'
import {
  buildPnlView,
  isTaxExpenseCategory,
  roundMoney,
  type HppItemView,
  type PnlView,
} from '../calc'
import { applyMonthlyWacFallback, computeMonthlyWacSnapshot, type PurchaseCostEntry } from '../hpp'
import { getGrossRevenue, periodDateToYearMonth } from '../revenue'
import { monthlyAdjustmentsInputSchema, monthlyIncentiveInputSchema } from '../schema'
import {
  currentUserId,
  formatDbError,
  relationName,
  requireNumber,
  type MutationResult,
} from './shared'

export interface MonthClose {
  pnl: PnlView
  /** Nominal pajak manual dari dialog Laba Rugi (null bila memakai otomatis dari Rekapan). */
  manualTaxAmount?: number | null
  /** Total pajak dari Rekapan Keuangan (kategori 'Pajak') untuk bulan ini. */
  recapTaxAmount?: number
}

interface HppRpcRow {
  item_id: string | null
  item_name: string | null
  consumed_base_qty: unknown
  weighted_average_cost: unknown
  actual_hpp: unknown
  scenario_40: unknown
  recorded_revenue: unknown
}

/** Returned when a month has no HPP summary yet; retrying cannot change it. */
export const EMPTY_HPP_ERROR = 'HPP tidak mengembalikan ringkasan bulan ini.'

export async function loadMonthClose(yearMonth: string): Promise<{ data: MonthClose | null; error: string | null }> {
  let range: { startDate: string; endDateExclusive: string }
  try {
    range = getMonthDateRange(yearMonth)
  } catch {
    return { data: null, error: 'Bulan laporan tidak valid.' }
  }

  const [hppRes, expenseRes, incentiveRes, grossRevenueRes] = await Promise.all([
    supabase.rpc('get_hpp_month', { p_month: range.startDate }),
    supabase
      .from('expenses')
      .select('amount, expense_categories(name)')
      .gte('expense_date', range.startDate)
      .lt('expense_date', range.endDateExclusive),
    supabase
      .from('monthly_incentives')
      .select('amount, tax_amount')
      .eq('period_month', range.startDate)
      .maybeSingle(),
    getGrossRevenue(yearMonth),
  ])

  if (hppRes.error) return { data: null, error: formatDbError(hppRes.error, 'Gagal memuat HPP bulan ini.') }
  if (expenseRes.error) return { data: null, error: formatDbError(expenseRes.error, 'Gagal memuat pengeluaran bulan ini.') }
  if (incentiveRes.error) return { data: null, error: formatDbError(incentiveRes.error, 'Gagal memuat insentif bulan ini.') }
  if (grossRevenueRes.error) return { data: null, error: grossRevenueRes.error }

  const hppRows = (hppRes.data ?? []) as HppRpcRow[]
  if (hppRows.length === 0) {
    return { data: null, error: EMPTY_HPP_ERROR }
  }

  const rpcRevenue = requireNumber(hppRows[0]?.recorded_revenue)
  const rpcComparison40 = requireNumber(hppRows[0]?.scenario_40)
  if (rpcRevenue === null || rpcComparison40 === null) {
    return { data: null, error: 'Pendapatan atau pembanding 40% dari database tidak bisa dibaca.' }
  }

  // Pendapatan Kotor diambil dari Nett Income Revenue Fase 1 (monthly_revenues) bila tercatat.
  const recordedRevenue = grossRevenueRes.data !== null ? grossRevenueRes.data : rpcRevenue
  const comparison40 = grossRevenueRes.data !== null ? roundMoney(recordedRevenue * 0.4) : rpcComparison40

  let items: HppItemView[] = []
  for (const row of hppRows) {
    if (!row.item_id) continue
    const consumed = requireNumber(row.consumed_base_qty)
    if (consumed === null) return { data: null, error: 'Kuantitas konsumsi dari database tidak bisa dibaca.' }
    const weighted = row.weighted_average_cost === null ? null : requireNumber(row.weighted_average_cost)
    const actual = row.actual_hpp === null ? null : requireNumber(row.actual_hpp)
    if (row.weighted_average_cost !== null && weighted === null) {
      return { data: null, error: 'Biaya rata-rata dari database tidak bisa dibaca.' }
    }
    if (row.actual_hpp !== null && actual === null) {
      return { data: null, error: 'HPP aktual dari database tidak bisa dibaca.' }
    }
    items.push({
      itemId: String(row.item_id),
      itemName: row.item_name?.trim() || 'Item',
      consumedBaseQty: consumed,
      weightedAverageCost: weighted,
      actualHpp: actual,
    })
  }

  // Jika ada item yang belum punya WAC dari goods_receipts, lengkapi dari snapshot Belanja Bulanan (Fase 2)
  // sampai bulan target (period_month <= range.startDate) agar histori bulan lalu tidak berubah.
  const missingCostIds = items.filter((item) => item.weightedAverageCost === null).map((item) => item.itemId)
  if (missingCostIds.length > 0) {
    const { data: purchaseRows, error: purchaseError } = await supabase
      .from('monthly_purchases')
      .select('item_id, period_month, actual_qty, cost, unit_price')
      .in('item_id', missingCostIds)
      .lte('period_month', range.startDate)
      .gt('actual_qty', 0)

    if (purchaseError) {
      return { data: null, error: formatDbError(purchaseError, 'Gagal memuat biaya dari Belanja Bulanan.') }
    }

    if (purchaseRows && purchaseRows.length > 0) {
      const entries: PurchaseCostEntry[] = []
      for (const p of purchaseRows) {
        const qty = requireNumber(p.actual_qty)
        const cost = requireNumber(p.cost)
        const unitPrice = p.unit_price === null ? null : requireNumber(p.unit_price)
        if (qty === null || qty <= 0) continue
        const totalCost =
          cost !== null && cost > 0
            ? cost
            : unitPrice !== null && unitPrice > 0
              ? qty * unitPrice
              : null
        if (totalCost === null || totalCost <= 0) continue
        entries.push({
          itemId: String(p.item_id),
          periodMonth: periodDateToYearMonth(String(p.period_month)),
          quantity: qty,
          totalCost,
        })
      }
      const wacSnapshot = computeMonthlyWacSnapshot(entries, yearMonth)
      items = applyMonthlyWacFallback(items, wacSnapshot)
    }
  }

  let otherExpenses = 0
  let recapTaxAmount = 0
  for (const expense of expenseRes.data ?? []) {
    const amount = requireNumber(expense.amount)
    if (amount === null) return { data: null, error: 'Jumlah pengeluaran dari database tidak bisa dibaca.' }
    const categoryName = relationName(
      expense.expense_categories as { name: string } | { name: string }[] | null,
    )
    if (isTaxExpenseCategory(categoryName)) {
      recapTaxAmount += amount
    } else {
      otherExpenses += amount
    }
  }
  otherExpenses = roundMoney(otherExpenses)
  recapTaxAmount = roundMoney(recapTaxAmount)

  let incentive = 0
  let manualTaxAmount: number | null = null
  if (incentiveRes.data) {
    const parsedIncentive = requireNumber(incentiveRes.data.amount)
    if (parsedIncentive === null) {
      return { data: null, error: 'Nominal insentif dari database tidak bisa dibaca.' }
    }
    incentive = roundMoney(parsedIncentive)

    const rawTax = (incentiveRes.data as { tax_amount?: unknown }).tax_amount
    if (rawTax !== null && rawTax !== undefined) {
      const parsedTax = requireNumber(rawTax)
      if (parsedTax === null) {
        return { data: null, error: 'Nominal pajak manual dari database tidak bisa dibaca.' }
      }
      manualTaxAmount = roundMoney(parsedTax)
    }
  }

  const effectiveTax = manualTaxAmount !== null ? manualTaxAmount : recapTaxAmount

  return {
    data: {
      pnl: buildPnlView({
        recordedRevenue,
        comparison40,
        items,
        incentive,
        tax: effectiveTax,
        otherExpenses,
      }),
      manualTaxAmount,
      recapTaxAmount,
    },
    error: null,
  }
}

export async function upsertMonthlyAdjustments(
  periodMonth: string,
  input: { incentive: unknown; taxAmount: unknown },
): Promise<MutationResult> {
  const parsed = monthlyAdjustmentsInputSchema.safeParse({
    periodMonth,
    incentive: input.incentive,
    taxAmount: input.taxAmount,
  })
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Nominal insentif atau pajak tidak valid.',
    }
  }

  let range: { startDate: string }
  try {
    range = getMonthDateRange(parsed.data.periodMonth)
  } catch {
    return { success: false, error: 'Bulan laporan tidak valid.' }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const { error } = await supabase.from('monthly_incentives').upsert(
    {
      period_month: range.startDate,
      amount: parsed.data.incentive,
      tax_amount: parsed.data.taxAmount,
      created_by: user.id,
      updated_by: user.id,
    },
    { onConflict: 'period_month' },
  )
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan insentif & pajak.') }
  return { success: true, error: null }
}

export async function upsertMonthlyIncentive(periodMonth: string, amount: unknown): Promise<MutationResult> {
  const parsed = monthlyIncentiveInputSchema.safeParse({ periodMonth, amount })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Nominal insentif tidak valid.' }
  }

  let range: { startDate: string }
  try {
    range = getMonthDateRange(parsed.data.periodMonth)
  } catch {
    return { success: false, error: 'Bulan insentif tidak valid.' }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const { error } = await supabase.from('monthly_incentives').upsert(
    {
      period_month: range.startDate,
      amount: parsed.data.amount,
      created_by: user.id,
      updated_by: user.id,
    },
    { onConflict: 'period_month' },
  )
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan insentif.') }
  return { success: true, error: null }
}
