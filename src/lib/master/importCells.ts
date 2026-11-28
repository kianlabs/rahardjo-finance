/** Cell-level helpers for master data import. Pure: no I/O, never evaluates formulas. */

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u2028\u2029\uFEFF]/g
const WHITESPACE_CONTROLS = /[\t\n\r]+/g
const MAX_ABS_NUMBER = 1e12

export type NumberCell = { ok: true; value: number | undefined } | { ok: false }

/** Trims, turns tabs/newlines into spaces, strips other control characters. Empty becomes undefined. */
export function cellToText(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined
  let text: string
  if (typeof value === 'string') text = value
  else if (typeof value === 'number') text = Number.isFinite(value) ? String(value) : ''
  else if (typeof value === 'boolean') text = value ? 'TRUE' : 'FALSE'
  else if (value instanceof Date) text = Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
  else return undefined
  const cleaned = text.replace(WHITESPACE_CONTROLS, ' ').replace(CONTROL_CHARS, '').trim()
  return cleaned === '' ? undefined : cleaned
}

/** Lower-cases and collapses spaces, underscores and hyphens: "Batas_Pemakaian  Per-Bulan" -> "batas pemakaian per bulan". */
export function normalizeKey(value: unknown): string {
  return (cellToText(value) ?? '')
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .trim()
}

/** Returns true when any cell marks the row as a [CONTOH] example row. */
export function isExampleRow(row: unknown[]): boolean {
  return row.some((cell) => {
    const text = cellToText(cell) ?? ''
    return /^\[?contoh\]?(\s|:|-|$)/i.test(text) || /\[\s*contoh\s*\]/i.test(text)
  })
}

/** Case-insensitive comparison key for names and codes. */
export function nameKey(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
}

function resolveSeparators(digits: string): string {
  const hasDot = digits.includes('.')
  const hasComma = digits.includes(',')
  if (hasDot && hasComma) {
    const decimal = digits.lastIndexOf('.') > digits.lastIndexOf(',') ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    return digits.split(thousands).join('').replace(decimal, '.')
  }
  if (hasComma) {
    return digits.split(',').length > 2 ? digits.split(',').join('') : digits.replace(',', '.')
  }
  if (hasDot) {
    const dots = digits.split('.').length - 1
    // "1.500" and "12.500.000" are Indonesian thousands; "0.500" and "12.5" are decimals.
    if (dots > 1 || /^[1-9]\d{0,2}\.\d{3}$/.test(digits.replace(/^[+-]/, ''))) return digits.split('.').join('')
  }
  return digits
}

/**
 * Parses a numeric cell. Accepts real numbers and text such as "1.500,5", "1500.5",
 * "Rp 1.500" or "1,5". Empty cells give { ok: true, value: undefined }.
 */
export function parseNumberCell(value: unknown): NumberCell {
  if (typeof value === 'number') {
    const valid = Number.isFinite(value) && Math.abs(value) <= MAX_ABS_NUMBER
    return valid ? { ok: true, value } : { ok: false }
  }
  const text = cellToText(value)
  if (text === undefined) return { ok: true, value: undefined }
  const compact = text.replace(/^rp\.?\s*/i, '').replace(/\s+/g, '')
  const wellFormed = /^[+-]?(\d[\d.,]*|[.,]\d+)$/.test(compact) && !/[.,]{2}|[.,]$/.test(compact)
  if (!wellFormed) return { ok: false }
  const parsed = Number(resolveSeparators(compact))
  if (!Number.isFinite(parsed) || Math.abs(parsed) > MAX_ABS_NUMBER) return { ok: false }
  return { ok: true, value: parsed }
}
