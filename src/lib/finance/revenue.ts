import { z } from 'zod'

import { getMonthDateRange } from '../monthly/dateUtils'
import { supabase } from '../supabase'
import type { MutationResult } from './api'
import { readNumeric } from './money'
import { blankToNull } from './schema'

const MAX_AMOUNT = 999999999999.99

function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 99
  const text = value.toString().toLowerCase()
  if (text.includes('e')) return 99
  const fraction = text.split('.')[1]
  return fraction ? fraction.length : 0
}

function revenueAmountSchema(label: string) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => Number.isFinite(value), { message: `${label} harus berupa angka` })
    .refine((value) => value >= 0, { message: `${label} tidak boleh negatif` })
    .refine((value) => value <= MAX_AMOUNT, { message: `${label} melebihi batas maksimal` })
    .refine((value) => decimalPlaces(value) <= 2, {
      message: `${label} maksimal 2 angka di belakang koma`,
    })
}

export const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

export const monthlyRevenueInputSchema = z.object({
  periodMonth: z.string().regex(YEAR_MONTH_REGEX, 'Periode bulan tidak valid (format YYYY-MM)'),
  omzetMoka: revenueAmountSchema('Omzet Moka'),
  tax: revenueAmountSchema('Tax'),
  gofood: revenueAmountSchema('GoFood'),
  shopeeFood: revenueAmountSchema('Shopee Food'),
  notes: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional()
    .or(z.literal('')),
})

export type MonthlyRevenueInput = z.infer<typeof monthlyRevenueInputSchema>

export interface RevenueComponents {
  omzetMoka: number
  tax: number
  gofood: number
  shopeeFood: number
}

export interface MonthlyRevenueRow extends RevenueComponents {
  id: string
  periodMonth: string
  nettIncome: number
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** Menghitung Nett Income = Omzet Moka + Tax + GoFood + Shopee Food (presisi 2 desimal). */
export function calculateNettIncome(components: RevenueComponents): number {
  const sum = components.omzetMoka + components.tax + components.gofood + components.shopeeFood
  if (!Number.isFinite(sum)) return 0
  return Math.round(sum * 100) / 100
}

/** Mengembalikan YYYY-MM saat ini sesuai zona waktu Asia/Jakarta. */
export function currentJakartaYearMonth(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value ?? ''
  const month = parts.find((part) => part.type === 'month')?.value ?? ''
  return `${year}-${month}`
}

/** Konversi nilai DATE DB ("2025-10-01") ke "2025-10". */
export function periodDateToYearMonth(periodDate: string): string {
  return periodDate.slice(0, 7)
}

/** Mengubah input teks angka (kosong dianggap 0) menjadi number, atau NaN bila tidak valid. */
export function parseRevenueFieldInput(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed === '') return 0
  const normalized = trimmed.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

/** Memeriksa apakah periode bulan sudah dipakai oleh record lain. */
export function hasDuplicatePeriodMonth(
  rows: Pick<MonthlyRevenueRow, 'id' | 'periodMonth'>[],
  periodMonth: string,
  excludeId?: string | null,
): boolean {
  return rows.some((row) => row.periodMonth === periodMonth && row.id !== excludeId)
}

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

function requireNumber(value: unknown): number | null {
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return null
  return parsed
}

interface RawMonthlyRevenueRow {
  id: unknown
  period_month: unknown
  omzet_moka: unknown
  tax: unknown
  gofood: unknown
  shopee_food: unknown
  nett_income: unknown
  notes: unknown
  created_at: unknown
  updated_at: unknown
}

function mapMonthlyRevenueRow(row: RawMonthlyRevenueRow): MonthlyRevenueRow | null {
  const omzetMoka = requireNumber(row.omzet_moka)
  const tax = requireNumber(row.tax)
  const gofood = requireNumber(row.gofood)
  const shopeeFood = requireNumber(row.shopee_food)
  const nettIncome = requireNumber(row.nett_income)

  if (
    omzetMoka === null ||
    tax === null ||
    gofood === null ||
    shopeeFood === null ||
    nettIncome === null
  ) {
    return null
  }

  return {
    id: String(row.id),
    periodMonth: periodDateToYearMonth(String(row.period_month)),
    omzetMoka,
    tax,
    gofood,
    shopeeFood,
    nettIncome,
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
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
