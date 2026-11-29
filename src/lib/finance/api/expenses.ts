import { supabase } from '../../supabase'
import { blankToNull, expenseCategoryInputSchema, expenseInputSchema } from '../schema'
import {
  currentUserId,
  formatDbError,
  requireNumber,
  type MutationResult,
} from './shared'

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

export async function deleteExpenseCategory(id: string): Promise<MutationResult> {
  const { error } = await supabase.from('expense_categories').delete().eq('id', id)
  if (error?.code === '23503') {
    return {
      success: false,
      error: 'Kategori tidak dapat dihapus karena masih digunakan oleh data pengeluaran atau budget. Gunakan tombol Nonaktifkan sebagai gantinya.',
    }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus kategori.') }
  return { success: true, error: null }
}

const EXPENSES_PAGE_SIZE = 1000

export async function listExpenses(): Promise<{ data: ExpenseRow[] | null; error: string | null }> {
  const rows: ExpenseRow[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('expenses')
      .select('id, category_id, expense_date, amount, payment_reference, notes, expense_categories(name)')
      .order('expense_date', { ascending: false })
      .range(from, from + EXPENSES_PAGE_SIZE - 1)

    if (error) return { data: null, error: formatDbError(error, 'Gagal memuat pengeluaran.') }

    const batch = data ?? []
    for (const row of batch) {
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

    if (batch.length < EXPENSES_PAGE_SIZE) break
    from += EXPENSES_PAGE_SIZE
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
