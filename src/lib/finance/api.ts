import { getMonthDateRange } from '../monthly/dateUtils'
import { supabase } from '../supabase'
import {
  budgetRemaining,
  buildPnlView,
  isTaxExpenseCategory,
  purchaseSettlement,
  roundMoney,
  type HppItemView,
  type PnlView,
} from './calc'
import { applyMonthlyWacFallback, computeMonthlyWacSnapshot, type PurchaseCostEntry } from './hpp'
import { readNumeric } from './money'
import { getGrossRevenue, periodDateToYearMonth } from './revenue'
import {
  blankToNull,
  budgetLineInputSchema,
  expenseCategoryInputSchema,
  expenseInputSchema,
  monthlyIncentiveInputSchema,
  paymentInputSchema,
  purchaseInputSchema,
  purchaseStatusSchema,
} from './schema'

interface DbError {
  message?: string
  code?: string
}

export interface MutationResult {
  success: boolean
  error: string | null
}

export interface ExpenseCategoryRow {
  id: string
  name: string
  isActive: boolean
}

export interface ExpenseRow {
  id: string
  categoryId: string
  categoryName: string
  expenseDate: string
  amount: number
  paymentReference: string | null
  notes: string | null
}

export interface BudgetLineRow {
  id: string
  categoryId: string
  categoryName: string
  plannedAmount: number
  actualAmount: number
  remainingAmount: number
}

export interface PurchaseLineRow {
  id: string
  itemId: string
  itemName: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface PaymentRow {
  id: string
  paidOn: string
  amount: number
  reference: string | null
}

export interface PurchaseRow {
  id: string
  vendorName: string
  purchasedOn: string
  status: 'DRAFT' | 'ORDERED' | 'CLOSED'
  notes: string | null
  lines: PurchaseLineRow[]
  payments: PaymentRow[]
  lineTotal: number
  paidTotal: number
  outstanding: number
  overpaid: number
}

export interface NamedOption {
  id: string
  name: string
}

export interface MonthClose {
  pnl: PnlView
}

function formatDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Data yang sama sudah ada.'
  }
  if (error?.code === '23514') {
    return 'Nilai tidak memenuhi batas yang diizinkan.'
  }
  if (error?.code === '23503') {
    return 'Data yang dipilih tidak ditemukan.'
  }
  if (/row-level security|akses ditolak/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengubah data keuangan.'
  }
  return message || fallback
}

function requireNumber(value: unknown): number | null {
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return null
  return parsed
}

async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

export async function listExpenseCategories(): Promise<{
  data: ExpenseCategoryRow[] | null
  error: string | null
}> {
  const { data, error } = await supabase
    .from('expense_categories')
    .select('id, name, is_active')
    .order('name', { ascending: true })

  if (error) return { data: null, error: formatDbError(error, 'Gagal memuat kategori pengeluaran.') }

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      isActive: Boolean(row.is_active),
    })),
    error: null,
  }
}

export async function createExpenseCategory(input: unknown): Promise<MutationResult> {
  const parsed = expenseCategoryInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Kategori tidak valid.' }
  }

  const { error } = await supabase.from('expense_categories').insert({ name: parsed.data.name })
  if (error?.code === '23505') {
    return { success: false, error: 'Nama kategori sudah digunakan.' }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan kategori.') }
  return { success: true, error: null }
}

export async function setExpenseCategoryActive(id: string, isActive: boolean): Promise<MutationResult> {
  const { error } = await supabase.from('expense_categories').update({ is_active: isActive }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status kategori.') }
  return { success: true, error: null }
}

export async function listExpenses(): Promise<{ data: ExpenseRow[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('expenses')
    .select('id, category_id, expense_date, amount, payment_reference, notes, expense_categories(name)')
    .order('expense_date', { ascending: false })

  if (error) return { data: null, error: formatDbError(error, 'Gagal memuat pengeluaran.') }

  const rows: ExpenseRow[] = []
  for (const row of data ?? []) {
    const amount = requireNumber(row.amount)
    if (amount === null) {
      return { data: null, error: 'Jumlah pengeluaran dari database tidak bisa dibaca.' }
    }
    const category = row.expense_categories as { name: string } | { name: string }[] | null
    const categoryName = Array.isArray(category) ? category[0]?.name : category?.name
    rows.push({
      id: String(row.id),
      categoryId: String(row.category_id),
      categoryName: categoryName || 'Kategori',
      expenseDate: String(row.expense_date),
      amount,
      paymentReference: row.payment_reference ? String(row.payment_reference) : null,
      notes: row.notes ? String(row.notes) : null,
    })
  }
  return { data: rows, error: null }
}

export async function createExpense(input: unknown): Promise<MutationResult> {
  const parsed = expenseInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Pengeluaran tidak valid.' }
  }
  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const { error } = await supabase.from('expenses').insert({
    category_id: parsed.data.categoryId,
    expense_date: parsed.data.expenseDate,
    amount: parsed.data.amount,
    payment_reference: blankToNull(parsed.data.paymentReference),
    notes: blankToNull(parsed.data.notes),
    created_by: user.id,
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan pengeluaran.') }
  return { success: true, error: null }
}

export async function listBudgetLines(yearMonth: string): Promise<{
  data: BudgetLineRow[] | null
  error: string | null
}> {
  let range: { startDate: string; endDateExclusive: string }
  try {
    range = getMonthDateRange(yearMonth)
  } catch {
    return { data: null, error: 'Bulan anggaran tidak valid.' }
  }

  const [periodRes, expenseRes] = await Promise.all([
    supabase
      .from('budget_periods')
      .select('id, budget_lines(id, category_id, planned_amount, expense_categories(name))')
      .eq('period_month', range.startDate)
      .maybeSingle(),
    supabase
      .from('expenses')
      .select('category_id, amount')
      .gte('expense_date', range.startDate)
      .lt('expense_date', range.endDateExclusive),
  ])
  const { data: period, error: periodError } = periodRes
  const { data: expenses, error: expenseError } = expenseRes
  if (periodError) return { data: null, error: formatDbError(periodError, 'Gagal memuat anggaran.') }
  if (expenseError) return { data: null, error: formatDbError(expenseError, 'Gagal memuat pengeluaran bulan ini.') }

  const actualByCategory = new Map<string, number>()
  for (const expense of expenses ?? []) {
    const amount = requireNumber(expense.amount)
    if (amount === null) return { data: null, error: 'Jumlah pengeluaran dari database tidak bisa dibaca.' }
    const categoryId = String(expense.category_id)
    actualByCategory.set(categoryId, (actualByCategory.get(categoryId) ?? 0) + amount)
  }

  const lines = (period?.budget_lines ?? []) as Array<{
    id: string
    category_id: string
    planned_amount: unknown
    expense_categories: { name: string } | { name: string }[] | null
  }>

  const rows: BudgetLineRow[] = []
  for (const line of lines) {
    const planned = requireNumber(line.planned_amount)
    if (planned === null) return { data: null, error: 'Jumlah rencana dari database tidak bisa dibaca.' }
    const category = line.expense_categories
    const categoryName = Array.isArray(category) ? category[0]?.name : category?.name
    const actual = actualByCategory.get(String(line.category_id)) ?? 0
    rows.push({
      id: String(line.id),
      categoryId: String(line.category_id),
      categoryName: categoryName || 'Kategori',
      plannedAmount: planned,
      actualAmount: actual,
      remainingAmount: budgetRemaining(planned, actual),
    })
  }
  rows.sort((a, b) => a.categoryName.localeCompare(b.categoryName, 'id'))
  return { data: rows, error: null }
}

export async function createBudgetLine(input: unknown): Promise<MutationResult> {
  const parsed = budgetLineInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Baris anggaran tidak valid.' }
  }

  let range: { startDate: string }
  try {
    range = getMonthDateRange(parsed.data.periodMonth)
  } catch {
    return { success: false, error: 'Bulan anggaran tidak valid.' }
  }

  const periodName = parsed.data.periodMonth
  const { data: existing, error: existingError } = await supabase
    .from('budget_periods')
    .select('id')
    .eq('period_month', range.startDate)
    .maybeSingle()
  if (existingError) return { success: false, error: formatDbError(existingError, 'Gagal memuat periode anggaran.') }

  let periodId = existing?.id ? String(existing.id) : ''
  if (!periodId) {
    const { data: created, error: createError } = await supabase
      .from('budget_periods')
      .insert({ period_month: range.startDate, name: periodName })
      .select('id')
      .single()
    if (createError) return { success: false, error: formatDbError(createError, 'Gagal membuat periode anggaran.') }
    periodId = String(created.id)
  }

  const { error } = await supabase.from('budget_lines').insert({
    period_id: periodId,
    category_id: parsed.data.categoryId,
    planned_amount: parsed.data.plannedAmount,
  })
  if (error?.code === '23505') {
    return { success: false, error: 'Kategori ini sudah punya baris anggaran pada bulan tersebut.' }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan baris anggaran.') }
  return { success: true, error: null }
}

export async function listPurchaseOptions(): Promise<{
  data: { vendors: NamedOption[]; items: NamedOption[] } | null
  error: string | null
}> {
  const [vendorsRes, itemsRes] = await Promise.all([
    supabase.from('vendors').select('id, name').eq('is_active', true).order('name', { ascending: true }),
    supabase.from('items').select('id, name').eq('is_active', true).order('name', { ascending: true }),
  ])
  if (vendorsRes.error) return { data: null, error: formatDbError(vendorsRes.error, 'Gagal memuat vendor.') }
  if (itemsRes.error) return { data: null, error: formatDbError(itemsRes.error, 'Gagal memuat item.') }
  return {
    data: {
      vendors: (vendorsRes.data ?? []).map((row) => ({ id: String(row.id), name: String(row.name) })),
      items: (itemsRes.data ?? []).map((row) => ({ id: String(row.id), name: String(row.name) })),
    },
    error: null,
  }
}

function relationName(value: { name: string } | { name: string }[] | null): string {
  if (Array.isArray(value)) return value[0]?.name || ''
  return value?.name || ''
}

export async function listPurchases(): Promise<{ data: PurchaseRow[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('purchases')
    .select(
      'id, purchased_on, status, notes, vendors(name), purchase_lines(id, item_id, quantity, unit_price, line_total, items(name)), payments(id, paid_on, amount, reference)',
    )
    .order('purchased_on', { ascending: false })

  if (error) return { data: null, error: formatDbError(error, 'Gagal memuat pembelian.') }

  const rows: PurchaseRow[] = []
  for (const row of data ?? []) {
    const status = purchaseStatusSchema.safeParse(row.status)
    if (!status.success) return { data: null, error: 'Status pembelian dari database tidak dikenali.' }

    const lines: PurchaseLineRow[] = []
    for (const line of (row.purchase_lines ?? []) as Array<{
      id: string
      item_id: string
      quantity: unknown
      unit_price: unknown
      line_total: unknown
      items: { name: string } | { name: string }[] | null
    }>) {
      const quantity = requireNumber(line.quantity)
      const unitPrice = requireNumber(line.unit_price)
      const lineTotal = requireNumber(line.line_total)
      if (quantity === null || unitPrice === null || lineTotal === null) {
        return { data: null, error: 'Rincian pembelian dari database tidak bisa dibaca.' }
      }
      lines.push({
        id: String(line.id),
        itemId: String(line.item_id),
        itemName: relationName(line.items) || 'Item',
        quantity,
        unitPrice,
        lineTotal,
      })
    }

    const payments: PaymentRow[] = []
    for (const payment of (row.payments ?? []) as Array<{
      id: string
      paid_on: string
      amount: unknown
      reference: string | null
    }>) {
      const amount = requireNumber(payment.amount)
      if (amount === null) return { data: null, error: 'Pembayaran dari database tidak bisa dibaca.' }
      payments.push({
        id: String(payment.id),
        paidOn: String(payment.paid_on),
        amount,
        reference: payment.reference ? String(payment.reference) : null,
      })
    }

    const lineTotal = lines.reduce((total, line) => total + line.lineTotal, 0)
    const paidTotal = payments.reduce((total, payment) => total + payment.amount, 0)
    const settlement = purchaseSettlement(lineTotal, paidTotal)
    rows.push({
      id: String(row.id),
      vendorName: relationName(row.vendors as { name: string } | { name: string }[] | null) || 'Vendor',
      purchasedOn: String(row.purchased_on),
      status: status.data,
      notes: row.notes ? String(row.notes) : null,
      lines,
      payments,
      lineTotal,
      paidTotal,
      outstanding: settlement.outstanding,
      overpaid: settlement.overpaid,
    })
  }
  return { data: rows, error: null }
}

export async function createPurchase(input: unknown): Promise<MutationResult> {
  const parsed = purchaseInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Pembelian tidak valid.' }
  }
  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const { data: purchase, error: purchaseError } = await supabase
    .from('purchases')
    .insert({
      vendor_id: parsed.data.vendorId,
      purchased_on: parsed.data.purchasedOn,
      status: 'DRAFT',
      notes: blankToNull(parsed.data.notes),
      created_by: user.id,
    })
    .select('id')
    .single()

  if (purchaseError || !purchase) {
    return { success: false, error: formatDbError(purchaseError, 'Gagal menyimpan pembelian.') }
  }

  const { error: lineError } = await supabase.from('purchase_lines').insert(
    parsed.data.lines.map((line) => ({
      purchase_id: purchase.id,
      item_id: line.itemId,
      quantity: line.quantity,
      unit_price: line.unitPrice,
    })),
  )
  if (lineError) {
    return {
      success: false,
      error: `Pembelian tersimpan tanpa rincian. ${formatDbError(lineError, 'Gagal menyimpan rincian pembelian.')}`,
    }
  }
  return { success: true, error: null }
}

export async function updatePurchaseStatus(purchaseId: string, status: unknown): Promise<MutationResult> {
  const parsed = purchaseStatusSchema.safeParse(status)
  if (!parsed.success) return { success: false, error: 'Status pembelian tidak valid.' }
  const { error } = await supabase.from('purchases').update({ status: parsed.data }).eq('id', purchaseId)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status pembelian.') }
  return { success: true, error: null }
}

export async function createPayment(input: unknown): Promise<MutationResult> {
  const parsed = paymentInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Pembayaran tidak valid.' }
  }
  const { error } = await supabase.from('payments').insert({
    purchase_id: parsed.data.purchaseId,
    paid_on: parsed.data.paidOn,
    amount: parsed.data.amount,
    reference: blankToNull(parsed.data.reference),
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan pembayaran.') }
  return { success: true, error: null }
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
      .select('amount')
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

    if (!purchaseError && purchaseRows && purchaseRows.length > 0) {
      const entries: PurchaseCostEntry[] = []
      for (const p of purchaseRows) {
        const qty = requireNumber(p.actual_qty)
        const cost = requireNumber(p.cost)
        const unitPrice = p.unit_price === null ? null : requireNumber(p.unit_price)
        if (qty === null || qty <= 0) continue
        const totalCost = cost !== null && cost > 0 ? cost : unitPrice !== null ? qty * unitPrice : null
        if (totalCost === null) continue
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
  let tax = 0
  for (const expense of expenseRes.data ?? []) {
    const amount = requireNumber(expense.amount)
    if (amount === null) return { data: null, error: 'Jumlah pengeluaran dari database tidak bisa dibaca.' }
    const categoryName = relationName(
      expense.expense_categories as { name: string } | { name: string }[] | null,
    )
    if (isTaxExpenseCategory(categoryName)) {
      tax += amount
    } else {
      otherExpenses += amount
    }
  }
  otherExpenses = roundMoney(otherExpenses)
  tax = roundMoney(tax)

  let incentive = 0
  if (incentiveRes.data) {
    const parsedIncentive = requireNumber(incentiveRes.data.amount)
    if (parsedIncentive === null) {
      return { data: null, error: 'Nominal insentif dari database tidak bisa dibaca.' }
    }
    incentive = roundMoney(parsedIncentive)
  }

  return {
    data: {
      pnl: buildPnlView({
        recordedRevenue,
        comparison40,
        items,
        incentive,
        tax,
        otherExpenses,
      }),
    },
    error: null,
  }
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

  const { data: existing, error: existingError } = await supabase
    .from('monthly_incentives')
    .select('id')
    .eq('period_month', range.startDate)
    .maybeSingle()
  if (existingError) {
    return { success: false, error: formatDbError(existingError, 'Gagal memuat insentif bulan ini.') }
  }

  if (existing?.id) {
    const { error } = await supabase
      .from('monthly_incentives')
      .update({ amount: parsed.data.amount, updated_by: user.id })
      .eq('id', existing.id)
    if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan insentif.') }
    return { success: true, error: null }
  }

  const { error } = await supabase.from('monthly_incentives').insert({
    period_month: range.startDate,
    amount: parsed.data.amount,
    created_by: user.id,
    updated_by: user.id,
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan insentif.') }
  return { success: true, error: null }
}
