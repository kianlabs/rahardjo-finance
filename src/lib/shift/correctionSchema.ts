import { z } from 'zod'
import { notesSchema, shiftLineSchema, validateNotes, validateShiftLines, type ShiftLineInput } from './calc'

export const correctionReasonSchema = z
  .string()
  .trim()
  .min(1, 'Alasan koreksi wajib diisi')
  .max(500, 'Alasan koreksi maksimal 500 karakter')

export const correctionSchema = z.object({
  reportId: z.string().uuid('ID laporan tidak valid'),
  reason: correctionReasonSchema,
  notes: notesSchema,
  lines: z.array(shiftLineSchema).min(1, 'Tidak ada item dalam koreksi'),
})

export type CorrectionInput = z.infer<typeof correctionSchema>

export interface CorrectionValidation {
  isValid: boolean
  error?: string
  errorsByItem: Record<string, string>
}

export function validateCorrection(input: {
  reportId: string
  reason: string
  notes?: string | null
  lines: ShiftLineInput[]
}): CorrectionValidation {
  const reason = correctionReasonSchema.safeParse(input.reason)
  if (!reason.success) {
    return {
      isValid: false,
      error: reason.error.issues[0]?.message ?? 'Alasan koreksi tidak valid',
      errorsByItem: {},
    }
  }

  const notes = validateNotes(input.notes)
  if (!notes.isValid) {
    return { isValid: false, error: notes.error ?? 'Catatan tidak valid', errorsByItem: {} }
  }

  const id = correctionSchema.shape.reportId.safeParse(input.reportId)
  if (!id.success) {
    return { isValid: false, error: id.error.issues[0]?.message ?? 'ID laporan tidak valid', errorsByItem: {} }
  }

  const lines = validateShiftLines(input.lines)
  if (!lines.isValid) {
    return {
      isValid: false,
      error: lines.generalError ?? 'Terdapat baris dengan input tidak valid',
      errorsByItem: lines.errorsByItem,
    }
  }

  return { isValid: true, errorsByItem: {} }
}
