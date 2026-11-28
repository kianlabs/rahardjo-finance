import type { ShiftRow } from '../../data/shiftReports'
import type { ImportParseResult, ImportPreviewRow } from '../parseUtils'

export interface ImportExecutionSummary {
  savedCount: number
  failedCount: number
  failures: { rowNumber: number; reason: string }[]
}

export function finalizeResult<T>(
  sheetName: string,
  allRows: ImportPreviewRow<T>[],
  skippedExampleRows: number,
): ImportParseResult<T> {
  const validRows = allRows.filter((r) => r.status === 'valid')
  const errorRows = allRows.filter((r) => r.status === 'error')
  const errors = errorRows.flatMap((r) => r.errors)
  return {
    sheetName,
    totalRows: allRows.length,
    skippedExampleRows,
    validRows,
    errorRows,
    allRows,
    errors,
    fileError: null,
  }
}

export function lookupItem<T extends { id: string; code: string; name: string }>(
  items: T[],
  codeText: string,
  nameText: string,
): T | null {
  const codeNorm = codeText.trim().toLowerCase()
  const nameNorm = nameText.trim().toLowerCase()
  if (codeNorm) {
    const byCode = items.find((i) => i.code.trim().toLowerCase() === codeNorm)
    if (byCode) return byCode
  }
  if (nameNorm) {
    const byName = items.find((i) => i.name.trim().toLowerCase() === nameNorm)
    if (byName) return byName
  }
  if (codeNorm) {
    const byNameFallback = items.find((i) => i.name.trim().toLowerCase() === codeNorm)
    if (byNameFallback) return byNameFallback
  }
  return null
}

export function resolveShift(shifts: ShiftRow[], raw: string): ShiftRow | null {
  const norm = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!norm) return null
  for (const s of shifts) {
    if (s.code.toLowerCase() === norm || s.name.toLowerCase() === norm) return s
  }
  if (/^(1|shift\s*1|shift_1|pagi)$/i.test(norm)) {
    return shifts.find((s) => s.code === 'SHIFT_1') ?? shifts[0] ?? null
  }
  if (/^(2|shift\s*2|shift_2|sore|malam)$/i.test(norm)) {
    return shifts.find((s) => s.code === 'SHIFT_2') ?? shifts[1] ?? null
  }
  return null
}

export async function runRowCommits<T>(
  validRows: ImportPreviewRow<T>[],
  saveRow: (data: T) => Promise<{ success: boolean; error: string | null }>,
): Promise<ImportExecutionSummary> {
  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const row of validRows) {
    if (!row.data) continue
    const res = await saveRow(row.data)
    if (res.success) {
      savedCount += 1
    } else {
      failures.push({ rowNumber: row.rowNumber, reason: res.error || 'Gagal menyimpan baris.' })
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}
