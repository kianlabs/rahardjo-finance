import { z } from 'zod'
import { MAX_REVENUE, parseRevenueInput, revenueSchema, type RevenueParseResult } from './revenue'
import type {
  ActiveItemWithUnit,
  CalcLineInput,
  LineValidationResult,
  ShiftCode,
  ShiftLineInput,
  ShiftReportLineRow,
  ShiftReportRow,
  ShiftReportStatus,
  ShiftRow,
} from './types'

export { MAX_REVENUE, parseRevenueInput, revenueSchema }
export type {
  ActiveItemWithUnit,
  CalcLineInput,
  LineValidationResult,
  RevenueParseResult,
  ShiftCode,
  ShiftLineInput,
  ShiftReportLineRow,
  ShiftReportRow,
  ShiftReportStatus,
  ShiftRow,
}

export function roundQty(num: number): number {
  return Math.round((num + Number.EPSILON) * 1000) / 1000
}

export function calcClosing(line: CalcLineInput): number {
  const o = Math.round((line.opening_qty || 0) * 1000)
  const i1 = Math.round((line.incoming_1_qty || 0) * 1000)
  const i2 = Math.round((line.incoming_2_qty || 0) * 1000)
  const s = Math.round((line.sold_qty || 0) * 1000)
  const c = Math.round((line.calibration_qty || 0) * 1000)
  const w = Math.round((line.waste_qty || 0) * 1000)
  return (o + i1 + i2 - s - c - w) / 1000
}

export function buildInitialLines(
  items: ActiveItemWithUnit[],
  reportId: string,
  existingLines: {
    item_id: string
    opening_qty: number
    incoming_1_qty: number
    incoming_2_qty: number
    sold_qty: number
    calibration_qty: number
    waste_qty: number
    waste_reason?: string | null
  }[]
): ShiftLineInput[] {
  const lineMap = new Map(existingLines.map((l) => [l.item_id, l]))
  return items.map((item) => {
    const existing = lineMap.get(item.id)
    const line: ShiftLineInput = {
      shift_report_id: reportId,
      item_id: item.id,
      item_code: item.code,
      item_name: item.name,
      unit_symbol: item.unit_symbol,
      opening_qty: existing?.opening_qty ?? 0,
      incoming_1_qty: existing?.incoming_1_qty ?? 0,
      incoming_2_qty: existing?.incoming_2_qty ?? 0,
      sold_qty: existing?.sold_qty ?? 0,
      calibration_qty: existing?.calibration_qty ?? 0,
      waste_qty: existing?.waste_qty ?? 0,
      waste_reason: existing?.waste_reason ?? '',
      closing_qty: 0,
    }
    line.closing_qty = calcClosing(line)
    return line
  })
}

export function getTodayLocalDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const qtySchema = z
  .number({ error: 'Kuantitas harus berupa angka' })
  .min(0, 'Kuantitas tidak boleh negatif')
  .refine(
    (val) => Number.isFinite(val) && Math.abs(Math.round(val * 1000) - val * 1000) < 1e-5,
    'Maksimal 3 angka di belakang koma (desimal)'
  )

export const notesSchema = z.string().max(500, 'Catatan maksimal 500 karakter').nullable().optional()

export const wasteReasonSchema = z.string().max(200, 'Alasan rusak maksimal 200 karakter').nullable().optional()

export const shiftLineSchema = z
  .object({
    id: z.string().uuid().optional(),
    shift_report_id: z.string().uuid().optional(),
    item_id: z.string().uuid('ID item harus UUID valid'),
    opening_qty: qtySchema,
    incoming_1_qty: qtySchema,
    incoming_2_qty: qtySchema,
    sold_qty: qtySchema,
    calibration_qty: qtySchema,
    waste_qty: qtySchema,
    waste_reason: wasteReasonSchema,
    closing_qty: z.number(),
  })
  .refine((l) => Math.abs(l.closing_qty - calcClosing(l)) < 1e-5, {
    message: 'Stok akhir harus sesuai dengan hasil kalkulasi rumus',
    path: ['closing_qty'],
  })
  .refine((l) => l.closing_qty >= 0, {
    message: 'Stok akhir tidak boleh negatif (pemakaian melebihi stok yang tersedia)',
    path: ['closing_qty'],
  })
  .superRefine((l, ctx) => {
    if (l.waste_qty > 0) {
      const trimmed = (l.waste_reason ?? '').trim()
      if (trimmed.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Alasan rusak/kedaluwarsa wajib diisi jika ada barang rusak',
          path: ['waste_reason'],
        })
      } else if (trimmed.length > 200) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Alasan rusak maksimal 200 karakter',
          path: ['waste_reason'],
        })
      }
    }
  })

export function validateShiftLines(lines: ShiftLineInput[]): LineValidationResult {
  if (!lines || lines.length === 0) {
    return { isValid: false, errorsByItem: {}, generalError: 'Tidak ada item dalam laporan shift' }
  }
  const errorsByItem: Record<string, string> = {}
  let hasError = false
  for (const line of lines) {
    const res = shiftLineSchema.safeParse(line)
    if (!res.success) {
      hasError = true
      errorsByItem[line.item_id] = res.error.issues[0]?.message ?? 'Data item tidak valid'
    }
  }
  return {
    isValid: !hasError,
    errorsByItem,
    generalError: hasError ? 'Terdapat baris dengan input tidak valid atau alasan rusak belum diisi' : undefined,
  }
}

export function validateNotes(notes?: string | null): { isValid: boolean; error?: string } {
  if (!notes) return { isValid: true }
  const res = notesSchema.safeParse(notes)
  if (!res.success) {
    return { isValid: false, error: res.error.issues[0]?.message ?? 'Catatan tidak valid' }
  }
  return { isValid: true }
}
