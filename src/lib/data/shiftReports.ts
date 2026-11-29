import { supabase } from '../supabase'
import {
  calcClosing,
  revenueSchema,
  validateNotes,
  validateShiftLines,
  type ActiveItemWithUnit,
  type ShiftLineInput,
  type ShiftReportLineRow,
  type ShiftReportRow,
  type ShiftRow,
} from '../shift/calc'

export type { ActiveItemWithUnit, ShiftLineInput, ShiftReportLineRow, ShiftReportRow, ShiftRow }

const REPORT_COLS = 'id, report_date, shift_id, incharge_id, status, submitted_at, notes, created_at, updated_at'
const LINE_COLS = 'id, shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, waste_reason, closing_qty, closing_calculated'

export async function fetchShifts(): Promise<{ data: ShiftRow[] | null; error: string | null }> {
  const { data, error } = await supabase.from('shifts').select('id, code, name, start_time, end_time').order('code', { ascending: true })
  if (error) return { data: null, error: `Gagal memuat daftar shift: ${error.message}` }
  return { data: (data as ShiftRow[]) || [], error: null }
}

export async function fetchActiveItems(): Promise<{ data: ActiveItemWithUnit[] | null; error: string | null }> {
  const [itemsRes, unitsRes, categoriesRes] = await Promise.all([
    supabase
      .from('items')
      .select('id, code, name, base_unit_id, category_id, is_active')
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase.from('units').select('id, symbol'),
    supabase.from('categories').select('id, name'),
  ])
  if (itemsRes.error) return { data: null, error: `Gagal memuat daftar item: ${itemsRes.error.message}` }
  if (unitsRes.error) return { data: null, error: `Gagal memuat daftar satuan: ${unitsRes.error.message}` }

  const unitMap = new Map((unitsRes.data || []).map((u) => [u.id, u.symbol]))
  const categoryMap = new Map((categoriesRes.data || []).map((c) => [c.id, c.name]))
  const mapped: ActiveItemWithUnit[] = (itemsRes.data || []).map((i) => ({
    id: i.id,
    code: i.code,
    name: i.name,
    base_unit_id: i.base_unit_id,
    unit_symbol: unitMap.get(i.base_unit_id) || '-',
    category_name: i.category_id ? categoryMap.get(i.category_id) : undefined,
  }))
  return { data: mapped, error: null }
}

export async function fetchShiftReport(reportDate: string, shiftId: string): Promise<{ data: ShiftReportRow | null; error: string | null }> {
  const { data, error } = await supabase.from('shift_reports').select(REPORT_COLS).eq('report_date', reportDate).eq('shift_id', shiftId).maybeSingle()
  if (error) return { data: null, error: `Gagal memuat laporan shift: ${error.message}` }
  return { data: data as ShiftReportRow | null, error: null }
}

export async function fetchShiftReportLines(reportId: string): Promise<{ data: ShiftReportLineRow[] | null; error: string | null }> {
  const { data, error } = await supabase.from('shift_report_lines').select(LINE_COLS).eq('shift_report_id', reportId)
  if (error) return { data: null, error: `Gagal memuat baris laporan shift: ${error.message}` }
  return { data: (data as ShiftReportLineRow[]) || [], error: null }
}

// Stok awal dihitung database (trigger). RPC ini menghitung ulang draft setelah stok bar berubah.
export async function refreshShiftDraftOpenings(reportId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('refresh_shift_draft_openings', { p_report_id: reportId })
  if (error) return { error: `Gagal menyegarkan stok awal: ${error.message}` }
  return { error: null }
}
export async function createShiftReportDraft(params: {
  reportDate: string
  shiftId: string
  userId: string
  activeItems: ActiveItemWithUnit[]
  notes?: string | null
}): Promise<{ data: ShiftReportRow | null; error: string | null }> {
  const notesValidation = validateNotes(params.notes)
  if (!notesValidation.isValid) return { data: null, error: notesValidation.error ?? 'Catatan tidak valid' }

  const { data: newReport, error: repErr } = await supabase
    .from('shift_reports')
    .insert({ report_date: params.reportDate, shift_id: params.shiftId, incharge_id: params.userId, status: 'DRAFT', notes: params.notes || null })
    .select(REPORT_COLS)
    .single()

  if (repErr || !newReport) return { data: null, error: `Gagal membuat draft laporan: ${repErr?.message ?? 'Terjadi kesalahan'}` }

  if (params.activeItems.length > 0) {
    const lines = params.activeItems.map((i) => ({
      shift_report_id: newReport.id,
      item_id: i.id,
      opening_qty: 0, // diisi otomatis oleh trigger database
      incoming_1_qty: 0, incoming_2_qty: 0,
      sold_qty: 0, calibration_qty: 0, waste_qty: 0,
      waste_reason: null, closing_qty: 0,
    }))
    const { error: linesErr } = await supabase.from('shift_report_lines').insert(lines)
    if (linesErr) return { data: null, error: `Gagal membuat baris awal laporan: ${linesErr.message}` }
  }

  return { data: newReport as ShiftReportRow, error: null }
}

export async function saveShiftReportDraft(params: {
  reportId: string
  notes?: string | null
  lines: ShiftLineInput[]
}): Promise<{ error: string | null }> {
  const lineVal = validateShiftLines(params.lines)
  if (!lineVal.isValid) return { error: lineVal.generalError ?? 'Validasi kuantitas gagal' }

  const notesVal = validateNotes(params.notes)
  if (!notesVal.isValid) return { error: notesVal.error ?? 'Catatan melebihi batas' }

  const upsertData = params.lines.map((l) => ({
    shift_report_id: params.reportId,
    item_id: l.item_id,
    opening_qty: l.opening_qty, incoming_1_qty: l.incoming_1_qty, incoming_2_qty: l.incoming_2_qty,
    sold_qty: l.sold_qty, calibration_qty: l.calibration_qty, waste_qty: l.waste_qty,
    waste_reason: l.waste_qty > 0 ? (l.waste_reason?.trim() || null) : null,
    closing_qty: calcClosing(l),
  }))

  const { error: linesErr } = await supabase.from('shift_report_lines').upsert(upsertData, { onConflict: 'shift_report_id,item_id' })
  if (linesErr) return { error: `Gagal menyimpan rincian stok shift: ${linesErr.message}` }

  const { error: headErr } = await supabase
    .from('shift_reports')
    .update({ notes: params.notes || null, updated_at: new Date().toISOString() })
    .eq('id', params.reportId)
    .eq('status', 'DRAFT')

  if (headErr) return { error: `Gagal menyimpan catatan laporan: ${headErr.message}` }
  return { error: null }
}

export async function submitShiftReport(reportId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('submit_shift_report', { p_report_id: reportId })
  if (error) return { error: `Gagal submit laporan: ${error.message}` }
  return { error: null }
}

export async function deleteShiftReport(reportId: string, reason?: string | null): Promise<{ error: string | null }> {
  const trimmedReason = reason?.trim() || null
  const { error } = await supabase.rpc('delete_shift_report', {
    p_report_id: reportId,
    p_reason: trimmedReason,
  })
  if (error) return { error: `Gagal menghapus laporan shift: ${error.message}` }
  return { error: null }
}

export async function setShiftRevenue(reportId: string, amount: number): Promise<{ error: string | null }> {
  const val = revenueSchema.safeParse(amount)
  if (!val.success) return { error: val.error.issues[0]?.message ?? 'Nominal omzet tidak valid' }

  const { error } = await supabase.rpc('set_shift_revenue', { p_report_id: reportId, p_amount: amount })
  if (error) return { error: `Gagal menyimpan omzet: ${error.message}` }
  return { error: null }
}

export async function fetchShiftRevenueEntered(reportId: string): Promise<{ data: boolean | null; error: string | null }> {
  const { data, error } = await supabase.rpc('shift_revenue_entered', { p_report_id: reportId })
  if (error) return { data: null, error: `Gagal memeriksa status omzet: ${error.message}` }
  return { data: Boolean(data), error: null }
}
