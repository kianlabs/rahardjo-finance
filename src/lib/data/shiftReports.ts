import { supabase } from '../supabase'
import {
  calcClosing,
  validateNotes,
  validateShiftLines,
  type ActiveItemWithUnit,
  type ShiftLineInput,
  type ShiftReportLineRow,
  type ShiftReportRow,
  type ShiftRow,
} from '../shift/calc'

export type { ActiveItemWithUnit, ShiftLineInput, ShiftReportLineRow, ShiftReportRow, ShiftRow }

export async function fetchShifts(): Promise<{ data: ShiftRow[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('shifts')
    .select('id, code, name, start_time, end_time')
    .order('code', { ascending: true })

  if (error) {
    return { data: null, error: `Gagal memuat daftar shift: ${error.message}` }
  }
  return { data: (data as ShiftRow[]) || [], error: null }
}

export async function fetchActiveItems(): Promise<{
  data: ActiveItemWithUnit[] | null
  error: string | null
}> {
  const { data: items, error: itemsError } = await supabase
    .from('items')
    .select('id, code, name, base_unit_id, is_active')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (itemsError) {
    return { data: null, error: `Gagal memuat daftar item: ${itemsError.message}` }
  }

  const { data: units, error: unitsError } = await supabase.from('units').select('id, symbol')
  if (unitsError) {
    return { data: null, error: `Gagal memuat daftar satuan: ${unitsError.message}` }
  }

  const unitMap = new Map((units || []).map((u) => [u.id, u.symbol]))
  const mapped: ActiveItemWithUnit[] = (items || []).map((i) => ({
    id: i.id,
    code: i.code,
    name: i.name,
    base_unit_id: i.base_unit_id,
    unit_symbol: unitMap.get(i.base_unit_id) || '-',
  }))

  return { data: mapped, error: null }
}

export async function fetchShiftReport(
  reportDate: string,
  shiftId: string
): Promise<{ data: ShiftReportRow | null; error: string | null }> {
  const { data, error } = await supabase
    .from('shift_reports')
    .select('id, report_date, shift_id, incharge_id, status, submitted_at, notes, created_at, updated_at')
    .eq('report_date', reportDate)
    .eq('shift_id', shiftId)
    .maybeSingle()

  if (error) {
    return { data: null, error: `Gagal memuat laporan shift: ${error.message}` }
  }
  return { data: data as ShiftReportRow | null, error: null }
}

export async function fetchShiftReportLines(
  reportId: string
): Promise<{ data: ShiftReportLineRow[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('shift_report_lines')
    .select('id, shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, closing_qty, closing_calculated')
    .eq('shift_report_id', reportId)

  if (error) {
    return { data: null, error: `Gagal memuat baris laporan shift: ${error.message}` }
  }
  return { data: (data as ShiftReportLineRow[]) || [], error: null }
}

export async function createShiftReportDraft(params: {
  reportDate: string
  shiftId: string
  userId: string
  activeItems: ActiveItemWithUnit[]
  notes?: string | null
}): Promise<{ data: ShiftReportRow | null; error: string | null }> {
  const notesValidation = validateNotes(params.notes)
  if (!notesValidation.isValid) {
    return { data: null, error: notesValidation.error ?? 'Catatan tidak valid' }
  }

  const { data: newReport, error: reportError } = await supabase
    .from('shift_reports')
    .insert({
      report_date: params.reportDate,
      shift_id: params.shiftId,
      incharge_id: params.userId,
      status: 'DRAFT',
      notes: params.notes || null,
    })
    .select('id, report_date, shift_id, incharge_id, status, submitted_at, notes, created_at, updated_at')
    .single()

  if (reportError || !newReport) {
    return {
      data: null,
      error: `Gagal membuat draft laporan: ${reportError?.message ?? 'Terjadi kesalahan sistem'}`,
    }
  }

  if (params.activeItems.length > 0) {
    const initialLines = params.activeItems.map((item) => ({
      shift_report_id: newReport.id,
      item_id: item.id,
      opening_qty: 0,
      incoming_1_qty: 0,
      incoming_2_qty: 0,
      sold_qty: 0,
      calibration_qty: 0,
      waste_qty: 0,
      closing_qty: 0,
    }))

    const { error: linesError } = await supabase.from('shift_report_lines').insert(initialLines)
    if (linesError) {
      return { data: null, error: `Gagal membuat baris awal laporan: ${linesError.message}` }
    }
  }

  return { data: newReport as ShiftReportRow, error: null }
}

export async function saveShiftReportDraft(params: {
  reportId: string
  notes?: string | null
  lines: ShiftLineInput[]
}): Promise<{ error: string | null }> {
  const lineValidation = validateShiftLines(params.lines)
  if (!lineValidation.isValid) {
    return { error: lineValidation.generalError ?? 'Validasi kuantitas gagal' }
  }

  const notesValidation = validateNotes(params.notes)
  if (!notesValidation.isValid) {
    return { error: notesValidation.error ?? 'Catatan melebihi batas' }
  }

  const upsertData = params.lines.map((l) => ({
    shift_report_id: params.reportId,
    item_id: l.item_id,
    opening_qty: l.opening_qty,
    incoming_1_qty: l.incoming_1_qty,
    incoming_2_qty: l.incoming_2_qty,
    sold_qty: l.sold_qty,
    calibration_qty: l.calibration_qty,
    waste_qty: l.waste_qty,
    closing_qty: calcClosing(l),
  }))

  const { error: linesError } = await supabase
    .from('shift_report_lines')
    .upsert(upsertData, { onConflict: 'shift_report_id,item_id' })

  if (linesError) {
    return { error: `Gagal menyimpan rincian stok shift: ${linesError.message}` }
  }

  const { error: headerError } = await supabase
    .from('shift_reports')
    .update({ notes: params.notes || null, updated_at: new Date().toISOString() })
    .eq('id', params.reportId)
    .eq('status', 'DRAFT')

  if (headerError) {
    return { error: `Gagal menyimpan catatan laporan: ${headerError.message}` }
  }

  return { error: null }
}

export async function submitShiftReport(reportId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('submit_shift_report', { p_report_id: reportId })
  if (error) {
    return { error: error.message }
  }
  return { error: null }
}
