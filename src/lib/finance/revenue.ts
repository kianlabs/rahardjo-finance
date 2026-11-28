import { getMonthDateRange } from '../monthly/dateUtils'
import { supabase } from '../supabase'
import type { MutationResult } from './api'
import {
  mapMonthlyRevenueRow,
  monthlyRevenueInputSchema,
  YEAR_MONTH_REGEX,
  type MonthlyRevenueRow,
  type RawMonthlyRevenueRow,
} from './revenueModel'
import { blankToNull } from './schema'

export * from './revenueModel'

interface DbError {
  message?: string
  code?: string
}

function formatRevenueDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Pendapatan untuk bulan tersebut sudah tercatat. Gunakan tombol edit untuk mengubahnya.'
  }
  if (error?.code === '23514') {
    return 'Nilai pendapatan tidak valid: semua angka harus 0 atau lebih.'
  }
  if (/row-level security|akses ditolak/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengelola data pendapatan.'
  }
  return message || fallback
}

async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatRevenueDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

const REVENUE_SELECT_COLUMNS =
  'id, period_month, omzet_moka, tax, gofood, shopee_food, nett_income, notes, created_at, updated_at'

export async function listMonthlyRevenues(): Promise<{
  data: MonthlyRevenueRow[] | null
  error: string | null
}> {
  const { data, error } = await supabase
    .from('monthly_revenues')
    .select(REVENUE_SELECT_COLUMNS)
    .order('period_month', { ascending: false })

  if (error) {
    return { data: null, error: formatRevenueDbError(error, 'Gagal memuat data pendapatan bulanan.') }
  }

  const rows: MonthlyRevenueRow[] = []
  for (const raw of (data ?? []) as RawMonthlyRevenueRow[]) {
    const mapped = mapMonthlyRevenueRow(raw)
    if (!mapped) {
      return { data: null, error: 'Data pendapatan dari database tidak bisa dibaca.' }
    }
    rows.push(mapped)
  }

  return { data: rows, error: null }
}

/**
 * Mengambil satu record pendapatan bulanan untuk periode YYYY-MM.
 * Disediakan untuk integrasi Fase 5 (Laporan Laba Rugi).
 */
export async function getMonthlyRevenue(yearMonth: string): Promise<{
  data: MonthlyRevenueRow | null
  error: string | null
}> {
  if (!YEAR_MONTH_REGEX.test(yearMonth)) {
    return { data: null, error: 'Periode bulan tidak valid (format YYYY-MM).' }
  }

  const range = getMonthDateRange(yearMonth)
  const { data, error } = await supabase
    .from('monthly_revenues')
    .select(REVENUE_SELECT_COLUMNS)
    .eq('period_month', range.startDate)
    .maybeSingle()

  if (error) {
    return { data: null, error: formatRevenueDbError(error, 'Gagal memuat pendapatan bulan tersebut.') }
  }
  if (!data) {
    return { data: null, error: null }
  }

  const mapped = mapMonthlyRevenueRow(data as RawMonthlyRevenueRow)
  if (!mapped) {
    return { data: null, error: 'Data pendapatan dari database tidak bisa dibaca.' }
  }

  return { data: mapped, error: null }
}

/**
 * Mengambil Pendapatan Kotor (Nett Income) untuk periode YYYY-MM.
 * Mengembalikan null bila bulan belum memiliki catatan pendapatan.
 * Disediakan untuk integrasi Fase 5 (Laporan Laba Rugi).
 */
export async function getGrossRevenue(yearMonth: string): Promise<{
  data: number | null
  error: string | null
}> {
  const result = await getMonthlyRevenue(yearMonth)
  if (result.error) return { data: null, error: result.error }
  return { data: result.data ? result.data.nettIncome : null, error: null }
}

export async function createMonthlyRevenue(input: unknown): Promise<MutationResult> {
  const parsed = monthlyRevenueInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data pendapatan tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const range = getMonthDateRange(parsed.data.periodMonth)
  const { error } = await supabase.from('monthly_revenues').insert({
    period_month: range.startDate,
    omzet_moka: parsed.data.omzetMoka,
    tax: parsed.data.tax,
    gofood: parsed.data.gofood,
    shopee_food: parsed.data.shopeeFood,
    notes: blankToNull(parsed.data.notes),
    created_by: user.id,
    updated_by: user.id,
  })

  if (error) {
    return { success: false, error: formatRevenueDbError(error, 'Gagal menyimpan pendapatan bulanan.') }
  }
  return { success: true, error: null }
}

export async function updateMonthlyRevenue(id: string, input: unknown): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID pendapatan tidak valid.' }
  const parsed = monthlyRevenueInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data pendapatan tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const range = getMonthDateRange(parsed.data.periodMonth)
  const { error } = await supabase
    .from('monthly_revenues')
    .update({
      period_month: range.startDate,
      omzet_moka: parsed.data.omzetMoka,
      tax: parsed.data.tax,
      gofood: parsed.data.gofood,
      shopee_food: parsed.data.shopeeFood,
      notes: blankToNull(parsed.data.notes),
      updated_by: user.id,
    })
    .eq('id', id)

  if (error) {
    return { success: false, error: formatRevenueDbError(error, 'Gagal memperbarui pendapatan bulanan.') }
  }
  return { success: true, error: null }
}

export async function deleteMonthlyRevenue(id: string): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID pendapatan tidak valid.' }
  const { error } = await supabase.from('monthly_revenues').delete().eq('id', id)
  if (error) {
    return { success: false, error: formatRevenueDbError(error, 'Gagal menghapus pendapatan bulanan.') }
  }
  return { success: true, error: null }
}
