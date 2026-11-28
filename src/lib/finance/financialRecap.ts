import { z } from 'zod'

import { supabase } from '../supabase'
import type { MutationResult } from './api'
import { readNumeric } from './money'
import { blankToNull } from './schema'

const MAX_AMOUNT = 999999999999.99

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100) / 100
}

function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 99
  const text = value.toString().toLowerCase()
  if (text.includes('e')) return 99
  const fraction = text.split('.')[1]
  return fraction ? fraction.length : 0
}

function recapAmountSchema(label: string) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => Number.isFinite(value), { message: `${label} harus berupa angka` })
    .refine((value) => value >= 0, { message: `${label} tidak boleh negatif` })
    .refine((value) => value <= MAX_AMOUNT, { message: `${label} melebihi batas maksimal` })
    .refine((value) => decimalPlaces(value) <= 2, {
      message: `${label} maksimal 2 angka di belakang koma`,
    })
}

export const ENTRY_DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export const dailyFinancialRecapInputSchema = z.object({
  entryDate: z
    .string()
    .regex(ENTRY_DATE_REGEX, 'Tanggal tidak valid (format YYYY-MM-DD)')
    .refine((value) => {
      const [y, m, d] = value.split('-').map(Number)
      const dt = new Date(Date.UTC(y, m - 1, d))
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
    }, 'Tanggal kalender tidak valid'),
  omzetMoka: recapAmountSchema('Omzet Moka'),
  tax: recapAmountSchema('Tax'),
  gofood: recapAmountSchema('GoFood'),
  shopeeFood: recapAmountSchema('Shopee Food'),
  saldoCash: recapAmountSchema('Saldo Uang Cash'),
  expenseOperasional: recapAmountSchema('Operasional'),
  expenseListrikAir: recapAmountSchema('Listrik/Air'),
  expenseWifi: recapAmountSchema('My Republik'),
  expensePajak: recapAmountSchema('Pajak'),
  expenseIuran: recapAmountSchema('Iuran'),
  expenseGaji: recapAmountSchema('Gaji'),
  expenseSewa: recapAmountSchema('Sewa Tempat').default(0),
  notes: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional()
    .or(z.literal('')),
})

export type DailyFinancialRecapInput = z.infer<typeof dailyFinancialRecapInputSchema>

export interface RecapIncomeComponents {
  omzetMoka: number
  tax: number
  gofood: number
  shopeeFood: number
}

export interface RecapExpenseComponents {
  expenseOperasional: number
  expenseListrikAir: number
  expenseWifi: number
  expensePajak: number
  expenseIuran: number
  expenseGaji: number
  expenseSewa: number
}

export interface RecapSheetFieldSpec {
  key:
    | 'entryDate'
    | 'omzetMoka'
    | 'tax'
    | 'gofood'
    | 'shopeeFood'
    | 'nettIncome'
    | 'expenseOperasional'
    | 'expenseListrikAir'
    | 'expenseWifi'
    | 'expensePajak'
    | 'expenseIuran'
    | 'expenseGaji'
    | 'expenseSewa'
    | 'totalPengeluaran'
    | 'saldoCash'
    | 'laba'
    | 'cashBalancing'
    | 'selisihCashBalancing'
    | 'presentaseProfit'
  label: string
  kind: 'input' | 'computed'
}

/**
 * Urutan dan label kolom input harian Rekapan Keuangan mengikuti sheet November client
 * (ditambah Shopee Food setelah GoFood sesuai rumus Desember):
 *   TANGGAL | OMZET MOKA | TAX | GOFOOD | SHOPEE FOOD | [NETT INCOME] |
 *   OPERASIONAL | LISTRIK/AIR | MY REPUBLIK | PAJAK | IURAN | GAJI | SEWA TEMPAT |
 *   [TOTAL PENGELUARAN] | SALDO UANG CASH | [LABA] | [CASH BALANCING] | [SELISIH] | [PRESENTASE]
 */
export const RECAP_SHEET_FIELDS: readonly RecapSheetFieldSpec[] = [
  { key: 'entryDate', label: 'Tanggal', kind: 'input' },
  { key: 'omzetMoka', label: 'Omzet Moka', kind: 'input' },
  { key: 'tax', label: 'Tax', kind: 'input' },
  { key: 'gofood', label: 'GoFood', kind: 'input' },
  { key: 'shopeeFood', label: 'Shopee Food', kind: 'input' },
  { key: 'nettIncome', label: 'Nett Income', kind: 'computed' },
  { key: 'expenseOperasional', label: 'Operasional', kind: 'input' },
  { key: 'expenseListrikAir', label: 'Listrik/Air', kind: 'input' },
  { key: 'expenseWifi', label: 'My Republik', kind: 'input' },
  { key: 'expensePajak', label: 'Pajak', kind: 'input' },
  { key: 'expenseIuran', label: 'Iuran', kind: 'input' },
  { key: 'expenseGaji', label: 'Gaji', kind: 'input' },
  { key: 'expenseSewa', label: 'Sewa Tempat', kind: 'input' },
  { key: 'totalPengeluaran', label: 'Total Pengeluaran', kind: 'computed' },
  { key: 'saldoCash', label: 'Saldo Uang Cash', kind: 'input' },
  { key: 'laba', label: 'Laba', kind: 'computed' },
  { key: 'cashBalancing', label: 'Cash Balancing', kind: 'computed' },
  { key: 'selisihCashBalancing', label: 'Selisih', kind: 'computed' },
  { key: 'presentaseProfit', label: 'Presentase Profit', kind: 'computed' },
] as const

export interface RecapComputedMetrics {
  nettIncome: number
  totalPengeluaran: number
  laba: number
  cashBalancing: number
  selisihCashBalancing: number
  /** Rasio Laba / Nett Income (mis. 0.7074 = 70,74%). Null bila Nett Income = 0. */
  presentaseProfit: number | null
}

export interface DailyFinancialRecapRow
  extends RecapIncomeComponents,
    RecapExpenseComponents,
    RecapComputedMetrics {
  id: string
  entryDate: string
  periodMonth: string
  saldoCash: number
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface MonthlyFinancialRecapSummary
  extends RecapIncomeComponents,
    RecapExpenseComponents,
    RecapComputedMetrics {
  periodMonth: string
  dayCount: number
  saldoCash: number
}

export interface OverallFinancialRecapTotal
  extends RecapIncomeComponents,
    RecapExpenseComponents,
    RecapComputedMetrics {
  monthCount: number
  dayCount: number
  saldoCash: number
}

/**
 * Rumus Desember (konsisten untuk semua bulan):
 *   Nett Income = Omzet Moka - Tax + GoFood + Shopee Food
 */
export function calculateRecapNettIncome(components: RecapIncomeComponents): number {
  return round2(components.omzetMoka - components.tax + components.gofood + components.shopeeFood)
}

/**
 * Total Pengeluaran = jumlah semua kategori pengeluaran TERMASUK Operasional dan Sewa Tempat:
 *   Operasional + Listrik/Air + My Republik + Pajak + Iuran + Gaji + Sewa Tempat
 */
export function calculateRecapTotalPengeluaran(components: RecapExpenseComponents): number {
  return round2(
    components.expenseOperasional +
      components.expenseListrikAir +
      components.expenseWifi +
      components.expensePajak +
      components.expenseIuran +
      components.expenseGaji +
      components.expenseSewa,
  )
}

/**
 * Hitung seluruh metrik Rekapan Keuangan berdasarkan rumus Desember:
 *   Nett Income = Omzet Moka - Tax + GoFood + Shopee Food
 *   Total Pengeluaran = Listrik/Air + Wifi + Operasional + Iuran + Gaji + Pajak
 *   Laba = Nett Income - Total Pengeluaran
 *   Cash Balancing = Nett Income - Total Pengeluaran (= Laba)
 *   Selisih Cash Balancing = Cash Balancing - Saldo Uang Cash
 *   Presentase Profit = Laba / Nett Income (null jika Nett Income === 0)
 */
export function calculateRecapMetrics(
  input: RecapIncomeComponents & RecapExpenseComponents & { saldoCash: number },
): RecapComputedMetrics {
  const nettIncome = calculateRecapNettIncome(input)
  const totalPengeluaran = calculateRecapTotalPengeluaran(input)
  const laba = round2(nettIncome - totalPengeluaran)
  const cashBalancing = laba
  const selisihCashBalancing = round2(cashBalancing - input.saldoCash)
  const presentaseProfit = nettIncome !== 0 ? laba / nettIncome : null

  return {
    nettIncome,
    totalPengeluaran,
    laba,
    cashBalancing,
    selisihCashBalancing,
    presentaseProfit,
  }
}

/**
 * Mengelompokkan data harian menjadi satu record rekap otomatis per bulan (YYYY-MM),
 * diurutkan dari bulan terbaru ke terlama.
 */
export function aggregateMonthlyFinancialRecaps(
  dailyRows: DailyFinancialRecapRow[],
): MonthlyFinancialRecapSummary[] {
  const grouped = new Map<string, DailyFinancialRecapRow[]>()
  for (const row of dailyRows) {
    const bucket = grouped.get(row.periodMonth)
    if (bucket) {
      bucket.push(row)
    } else {
      grouped.set(row.periodMonth, [row])
    }
  }

  const summaries: MonthlyFinancialRecapSummary[] = []
  for (const [periodMonth, rows] of grouped.entries()) {
    let omzetMoka = 0
    let tax = 0
    let gofood = 0
    let shopeeFood = 0
    let saldoCash = 0
    let expenseListrikAir = 0
    let expenseWifi = 0
    let expenseOperasional = 0
    let expenseIuran = 0
    let expenseGaji = 0
    let expensePajak = 0
    let expenseSewa = 0

    for (const r of rows) {
      omzetMoka += r.omzetMoka
      tax += r.tax
      gofood += r.gofood
      shopeeFood += r.shopeeFood
      saldoCash += r.saldoCash
      expenseListrikAir += r.expenseListrikAir
      expenseWifi += r.expenseWifi
      expenseOperasional += r.expenseOperasional
      expenseIuran += r.expenseIuran
      expenseGaji += r.expenseGaji
      expensePajak += r.expensePajak
      expenseSewa += r.expenseSewa
    }

    const base = {
      omzetMoka: round2(omzetMoka),
      tax: round2(tax),
      gofood: round2(gofood),
      shopeeFood: round2(shopeeFood),
      saldoCash: round2(saldoCash),
      expenseListrikAir: round2(expenseListrikAir),
      expenseWifi: round2(expenseWifi),
      expenseOperasional: round2(expenseOperasional),
      expenseIuran: round2(expenseIuran),
      expenseGaji: round2(expenseGaji),
      expensePajak: round2(expensePajak),
      expenseSewa: round2(expenseSewa),
    }

    summaries.push({
      periodMonth,
      dayCount: rows.length,
      ...base,
      ...calculateRecapMetrics(base),
    })
  }

  summaries.sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))
  return summaries
}

/**
 * Menghitung baris TOTAL keseluruhan dari rekap bulanan.
 * Presentase Profit TOTAL = Laba TOTAL / Nett Income TOTAL (BUKAN jumlah persen).
 */
export function calculateOverallFinancialRecapTotal(
  monthlySummaries: MonthlyFinancialRecapSummary[],
): OverallFinancialRecapTotal {
  let dayCount = 0
  let omzetMoka = 0
  let tax = 0
  let gofood = 0
  let shopeeFood = 0
  let saldoCash = 0
  let expenseListrikAir = 0
  let expenseWifi = 0
  let expenseOperasional = 0
  let expenseIuran = 0
  let expenseGaji = 0
  let expensePajak = 0
  let expenseSewa = 0

  for (const m of monthlySummaries) {
    dayCount += m.dayCount
    omzetMoka += m.omzetMoka
    tax += m.tax
    gofood += m.gofood
    shopeeFood += m.shopeeFood
    saldoCash += m.saldoCash
    expenseListrikAir += m.expenseListrikAir
    expenseWifi += m.expenseWifi
    expenseOperasional += m.expenseOperasional
    expenseIuran += m.expenseIuran
    expenseGaji += m.expenseGaji
    expensePajak += m.expensePajak
    expenseSewa += m.expenseSewa
  }

  const base = {
    omzetMoka: round2(omzetMoka),
    tax: round2(tax),
    gofood: round2(gofood),
    shopeeFood: round2(shopeeFood),
    saldoCash: round2(saldoCash),
    expenseListrikAir: round2(expenseListrikAir),
    expenseWifi: round2(expenseWifi),
    expenseOperasional: round2(expenseOperasional),
    expenseIuran: round2(expenseIuran),
    expenseGaji: round2(expenseGaji),
    expensePajak: round2(expensePajak),
    expenseSewa: round2(expenseSewa),
  }

  return {
    monthCount: monthlySummaries.length,
    dayCount,
    ...base,
    ...calculateRecapMetrics(base),
  }
}

/** Format rasio profit menjadi persen Indonesia (mis. 0.70741 -> "70,74%"). */
export function formatProfitPercent(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return '—'
  const pct = ratio * 100
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(pct)}%`
}

/** Mengembalikan YYYY-MM-DD saat ini sesuai zona waktu Asia/Jakarta. */
export function currentJakartaDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  const day = parts.find((p) => p.type === 'day')?.value ?? ''
  return `${year}-${month}-${day}`
}

/** Mengubah input teks angka (kosong dianggap 0) menjadi number, atau NaN bila tidak valid. */
export function parseRecapFieldInput(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed === '') return 0
  const normalized = trimmed.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

/** Memeriksa apakah tanggal sudah dipakai oleh record harian lain. */
export function hasDuplicateEntryDate(
  rows: Pick<DailyFinancialRecapRow, 'id' | 'entryDate'>[],
  entryDate: string,
  excludeId?: string | null,
): boolean {
  return rows.some((row) => row.entryDate === entryDate && row.id !== excludeId)
}

interface DbError {
  message?: string
  code?: string
}

function formatRecapDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Input harian untuk tanggal tersebut sudah tercatat. Gunakan tombol edit untuk mengubahnya.'
  }
  if (error?.code === '23514') {
    return 'Nilai rekapan tidak valid: semua nominal harus 0 atau lebih.'
  }
  if (/row-level security|akses ditolak/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengelola Rekapan Keuangan.'
  }
  return message || fallback
}

function requireNumber(value: unknown): number | null {
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return null
  return parsed
}

interface RawDailyFinancialRecapRow {
  id: unknown
  entry_date: unknown
  omzet_moka: unknown
  tax: unknown
  gofood: unknown
  shopee_food: unknown
  saldo_cash: unknown
  expense_listrik_air: unknown
  expense_wifi: unknown
  expense_operasional: unknown
  expense_iuran: unknown
  expense_gaji: unknown
  expense_pajak: unknown
  expense_sewa?: unknown
  notes: unknown
  created_at: unknown
  updated_at: unknown
}

function mapDailyFinancialRecapRow(raw: RawDailyFinancialRecapRow): DailyFinancialRecapRow | null {
  const omzetMoka = requireNumber(raw.omzet_moka)
  const tax = requireNumber(raw.tax)
  const gofood = requireNumber(raw.gofood)
  const shopeeFood = requireNumber(raw.shopee_food)
  const saldoCash = requireNumber(raw.saldo_cash)
  const expenseListrikAir = requireNumber(raw.expense_listrik_air)
  const expenseWifi = requireNumber(raw.expense_wifi)
  const expenseOperasional = requireNumber(raw.expense_operasional)
  const expenseIuran = requireNumber(raw.expense_iuran)
  const expenseGaji = requireNumber(raw.expense_gaji)
  const expensePajak = requireNumber(raw.expense_pajak)
  const expenseSewa = raw.expense_sewa === undefined ? 0 : requireNumber(raw.expense_sewa)

  if (
    omzetMoka === null ||
    tax === null ||
    gofood === null ||
    shopeeFood === null ||
    saldoCash === null ||
    expenseListrikAir === null ||
    expenseWifi === null ||
    expenseOperasional === null ||
    expenseIuran === null ||
    expenseGaji === null ||
    expensePajak === null ||
    expenseSewa === null
  ) {
    return null
  }

  const entryDate = String(raw.entry_date).slice(0, 10)
  const base = {
    omzetMoka,
    tax,
    gofood,
    shopeeFood,
    saldoCash,
    expenseListrikAir,
    expenseWifi,
    expenseOperasional,
    expenseIuran,
    expenseGaji,
    expensePajak,
    expenseSewa,
  }

  return {
    id: String(raw.id),
    entryDate,
    periodMonth: entryDate.slice(0, 7),
    ...base,
    ...calculateRecapMetrics(base),
    notes: raw.notes ? String(raw.notes) : null,
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  }
}

async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatRecapDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

const RECAP_SELECT_COLUMNS =
  'id, entry_date, omzet_moka, tax, gofood, shopee_food, saldo_cash, expense_listrik_air, expense_wifi, expense_operasional, expense_iuran, expense_gaji, expense_pajak, expense_sewa, notes, created_at, updated_at'

export async function listDailyFinancialRecaps(): Promise<{
  data: DailyFinancialRecapRow[] | null
  error: string | null
}> {
  const { data, error } = await supabase
    .from('daily_financial_recaps')
    .select(RECAP_SELECT_COLUMNS)
    .order('entry_date', { ascending: false })

  if (error) {
    return {
      data: null,
      error: formatRecapDbError(error, 'Gagal memuat data Rekapan Keuangan.'),
    }
  }

  const rows: DailyFinancialRecapRow[] = []
  for (const raw of (data ?? []) as RawDailyFinancialRecapRow[]) {
    const mapped = mapDailyFinancialRecapRow(raw)
    if (!mapped) {
      return { data: null, error: 'Data Rekapan Keuangan dari database tidak bisa dibaca.' }
    }
    rows.push(mapped)
  }

  return { data: rows, error: null }
}

export async function createDailyFinancialRecap(input: unknown): Promise<MutationResult> {
  const parsed = dailyFinancialRecapInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data rekapan harian tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const d = parsed.data
  const { error } = await supabase.from('daily_financial_recaps').insert({
    entry_date: d.entryDate,
    omzet_moka: d.omzetMoka,
    tax: d.tax,
    gofood: d.gofood,
    shopee_food: d.shopeeFood,
    saldo_cash: d.saldoCash,
    expense_listrik_air: d.expenseListrikAir,
    expense_wifi: d.expenseWifi,
    expense_operasional: d.expenseOperasional,
    expense_iuran: d.expenseIuran,
    expense_gaji: d.expenseGaji,
    expense_pajak: d.expensePajak,
    expense_sewa: d.expenseSewa,
    notes: blankToNull(d.notes),
    created_by: user.id,
    updated_by: user.id,
  })

  if (error) {
    return {
      success: false,
      error: formatRecapDbError(error, 'Gagal menyimpan input harian Rekapan Keuangan.'),
    }
  }
  return { success: true, error: null }
}

export async function updateDailyFinancialRecap(
  id: string,
  input: unknown,
): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID rekapan harian tidak valid.' }
  const parsed = dailyFinancialRecapInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data rekapan harian tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const d = parsed.data
  const { error } = await supabase
    .from('daily_financial_recaps')
    .update({
      entry_date: d.entryDate,
      omzet_moka: d.omzetMoka,
      tax: d.tax,
      gofood: d.gofood,
      shopee_food: d.shopeeFood,
      saldo_cash: d.saldoCash,
      expense_listrik_air: d.expenseListrikAir,
      expense_wifi: d.expenseWifi,
      expense_operasional: d.expenseOperasional,
      expense_iuran: d.expenseIuran,
      expense_gaji: d.expenseGaji,
      expense_pajak: d.expensePajak,
      expense_sewa: d.expenseSewa,
      notes: blankToNull(d.notes),
      updated_by: user.id,
    })
    .eq('id', id)

  if (error) {
    return {
      success: false,
      error: formatRecapDbError(error, 'Gagal memperbarui input harian Rekapan Keuangan.'),
    }
  }
  return { success: true, error: null }
}

export async function deleteDailyFinancialRecap(id: string): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID rekapan harian tidak valid.' }
  const { error } = await supabase.from('daily_financial_recaps').delete().eq('id', id)
  if (error) {
    return {
      success: false,
      error: formatRecapDbError(error, 'Gagal menghapus input harian Rekapan Keuangan.'),
    }
  }
  return { success: true, error: null }
}
