import { supabase } from '../supabase'
import type { MutationResult } from './api'
import {
  dailyFinancialRecapInputSchema,
  mapDailyFinancialRecapRow,
  type DailyFinancialRecapRow,
  type RawDailyFinancialRecapRow,
} from './financialRecapModel'
import { blankToNull } from './schema'

export * from './financialRecapModel'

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

async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatRecapDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

const RECAP_SELECT_COLUMNS =
  'id, entry_date, omzet_moka, tax, gofood, shopee_food, saldo_cash, expense_listrik_air, expense_wifi, expense_operasional, expense_iuran, expense_gaji, expense_pajak, expense_sewa, notes, created_at, updated_at'
const RECAP_PAGE_SIZE = 1000

export async function listDailyFinancialRecaps(): Promise<{
  data: DailyFinancialRecapRow[] | null
  error: string | null
}> {
  const rows: DailyFinancialRecapRow[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('daily_financial_recaps')
      .select(RECAP_SELECT_COLUMNS)
      .order('entry_date', { ascending: false })
      .range(from, from + RECAP_PAGE_SIZE - 1)

    if (error) {
      return {
        data: null,
        error: formatRecapDbError(error, 'Gagal memuat data Rekapan Keuangan.'),
      }
    }

    const batch = (data ?? []) as RawDailyFinancialRecapRow[]
    for (const raw of batch) {
      const mapped = mapDailyFinancialRecapRow(raw)
      if (!mapped) {
        return { data: null, error: 'Data Rekapan Keuangan dari database tidak bisa dibaca.' }
      }
      rows.push(mapped)
    }

    if (batch.length < RECAP_PAGE_SIZE) break
    from += RECAP_PAGE_SIZE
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
