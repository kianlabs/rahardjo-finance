import { getMonthDateRange } from '../monthly/dateUtils'
import { supabase } from '../supabase'
import type { MutationResult } from './api'
import {
  aggregateRealizedByItem,
  mapMonthlyPurchaseItemOption,
  mapMonthlyPurchaseRow,
  monthlyPurchaseInputSchema,
  type MonthlyPurchaseItemOption,
  type MonthlyPurchaseReceiptSummary,
  type MonthlyPurchaseRow,
  type RawItemOption,
  type RawMonthlyPurchaseRow,
} from './monthlyPurchaseModel'
import { YEAR_MONTH_REGEX } from './revenueModel'
import { blankToNull } from './schema'

export * from './monthlyPurchaseModel'

interface DbError {
  message?: string
  code?: string
}

function formatPurchaseDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23503') {
    return 'Item Master Data yang dipilih tidak ditemukan.'
  }
  if (error?.code === '23514') {
    return 'Nilai belanja bulanan tidak valid: semua angka harus 0 atau lebih.'
  }
  if (/row-level security|akses ditolak/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengelola data belanja bulanan.'
  }
  return message || fallback
}

async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatPurchaseDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

const MONTHLY_PURCHASE_SELECT =
  'id, period_month, item_id, qty_product, planned_qty, unit_price, total_price, budget, cost, actual_qty, transaction_date, vendor, paid_by, notes, created_at, updated_at, items(code, name, units:base_unit_id(symbol, name), categories:category_id(name))'

export async function listMonthlyPurchaseItems(): Promise<{
  data: MonthlyPurchaseItemOption[] | null
  error: string | null
}> {
  const { data, error } = await supabase
    .from('items')
    .select('id, code, name, is_active, units:base_unit_id(name, symbol), categories:category_id(name)')
    .order('name', { ascending: true })

  if (error) {
    return { data: null, error: formatPurchaseDbError(error, 'Gagal memuat daftar item Master Data.') }
  }

  const options: MonthlyPurchaseItemOption[] = ((data ?? []) as RawItemOption[]).map(
    mapMonthlyPurchaseItemOption,
  )

  return { data: options, error: null }
}

export async function listMonthlyPurchases(yearMonth: string): Promise<{
  data: MonthlyPurchaseRow[] | null
  error: string | null
}> {
  if (!YEAR_MONTH_REGEX.test(yearMonth)) {
    return { data: null, error: 'Periode bulan tidak valid (format YYYY-MM).' }
  }

  const range = getMonthDateRange(yearMonth)
  const { data, error } = await supabase
    .from('monthly_purchases')
    .select(MONTHLY_PURCHASE_SELECT)
    .eq('period_month', range.startDate)
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: formatPurchaseDbError(error, 'Gagal memuat data belanja bulanan.') }
  }

  const rows: MonthlyPurchaseRow[] = []
  for (const raw of (data ?? []) as RawMonthlyPurchaseRow[]) {
    const mapped = mapMonthlyPurchaseRow(raw)
    if (!mapped) {
      return { data: null, error: 'Data belanja bulanan dari database tidak bisa dibaca.' }
    }
    rows.push(mapped)
  }

  return { data: rows, error: null }
}

/**
 * Mengambil agregasi Realisasi Pembelian per item untuk bulan tertentu (YYYY-MM).
 * Disediakan untuk integrasi Fase 3 (Barang Masuk Gudang; pengecualian Buah & Es Batu di Fase 3).
 */
export async function getMonthlyPurchaseRealizedByItem(yearMonth: string): Promise<{
  data: MonthlyPurchaseReceiptSummary[] | null
  error: string | null
}> {
  const result = await listMonthlyPurchases(yearMonth)
  if (result.error || !result.data) {
    return { data: null, error: result.error }
  }
  return { data: aggregateRealizedByItem(result.data, yearMonth), error: null }
}

export async function createMonthlyPurchase(input: unknown): Promise<MutationResult> {
  const parsed = monthlyPurchaseInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data belanja bulanan tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const range = getMonthDateRange(parsed.data.periodMonth)
  const { error } = await supabase.from('monthly_purchases').insert({
    period_month: range.startDate,
    item_id: parsed.data.itemId,
    qty_product: blankToNull(parsed.data.qtyProduct),
    planned_qty: parsed.data.plannedQty,
    unit_price: parsed.data.unitPrice,
    cost: parsed.data.cost,
    actual_qty: parsed.data.actualQty,
    transaction_date: blankToNull(parsed.data.transactionDate),
    vendor: blankToNull(parsed.data.vendor),
    paid_by: blankToNull(parsed.data.paidBy),
    notes: blankToNull(parsed.data.notes),
    created_by: user.id,
    updated_by: user.id,
  })

  if (error) {
    return { success: false, error: formatPurchaseDbError(error, 'Gagal menyimpan belanja bulanan.') }
  }
  return { success: true, error: null }
}

export async function updateMonthlyPurchase(id: string, input: unknown): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID belanja bulanan tidak valid.' }
  const parsed = monthlyPurchaseInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data belanja bulanan tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const range = getMonthDateRange(parsed.data.periodMonth)
  const { error } = await supabase
    .from('monthly_purchases')
    .update({
      period_month: range.startDate,
      item_id: parsed.data.itemId,
      qty_product: blankToNull(parsed.data.qtyProduct),
      planned_qty: parsed.data.plannedQty,
      unit_price: parsed.data.unitPrice,
      cost: parsed.data.cost,
      actual_qty: parsed.data.actualQty,
      transaction_date: blankToNull(parsed.data.transactionDate),
      vendor: blankToNull(parsed.data.vendor),
      paid_by: blankToNull(parsed.data.paidBy),
      notes: blankToNull(parsed.data.notes),
      updated_by: user.id,
    })
    .eq('id', id)

  if (error) {
    return { success: false, error: formatPurchaseDbError(error, 'Gagal memperbarui belanja bulanan.') }
  }
  return { success: true, error: null }
}

export async function deleteMonthlyPurchase(id: string): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID belanja bulanan tidak valid.' }
  const { error } = await supabase.from('monthly_purchases').delete().eq('id', id)
  if (error) {
    return { success: false, error: formatPurchaseDbError(error, 'Gagal menghapus belanja bulanan.') }
  }
  return { success: true, error: null }
}
