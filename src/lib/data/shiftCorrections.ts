import { supabase } from '../supabase'
import { calcClosing, type ShiftLineInput } from '../shift/calc'
import { validateCorrection } from '../shift/correctionSchema'

export async function correctShiftReport(params: {
  reportId: string
  reason: string
  notes?: string | null
  lines: ShiftLineInput[]
}): Promise<{ error: string | null }> {
  const validation = validateCorrection(params)
  if (!validation.isValid) return { error: validation.error ?? 'Koreksi tidak valid' }

  const notes = params.notes?.trim() ? params.notes.trim() : null
  const { error } = await supabase.rpc('correct_shift_report', {
    p_report_id: params.reportId,
    p_reason: params.reason.trim(),
    p_lines: {
      notes,
      lines: params.lines.map((line) => ({
        item_id: line.item_id,
        opening_qty: line.opening_qty,
        incoming_1_qty: line.incoming_1_qty,
        incoming_2_qty: line.incoming_2_qty,
        sold_qty: line.sold_qty,
        calibration_qty: line.calibration_qty,
        waste_qty: line.waste_qty,
        waste_reason: line.waste_qty > 0 ? line.waste_reason?.trim() || null : null,
        closing_qty: calcClosing(line),
      })),
    },
  })

  if (error) return { error: `Gagal menyimpan koreksi: ${error.message}` }
  return { error: null }
}
