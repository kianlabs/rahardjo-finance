import { getMonthDateRange } from '../../monthly/dateUtils'
import { supabase } from '../../supabase'
import { budgetRemaining } from '../calc'
import { budgetLineInputSchema } from '../schema'
import { formatDbError, requireNumber, type MutationResult } from './shared'

export interface BudgetLineRow {
  id: string
  categoryId: string
  categoryName: string
  plannedAmount: number
  actualAmount: number
  remainingAmount: number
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

export async function deleteBudgetLine(lineId: string): Promise<MutationResult> {
  const { error } = await supabase.from('budget_lines').delete().eq('id', lineId)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus baris anggaran.') }
  return { success: true, error: null }
}
