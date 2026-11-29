import { YEAR_MONTH_REGEX } from '../finance/revenueModel'

export interface ImportValidationError {
  rowNumber: number
  column: string
  reason: string
}

export interface ImportPreviewRow<T> {
  rowNumber: number
  status: 'valid' | 'error'
  raw: Record<string, string>
  data: T | null
  errors: ImportValidationError[]
}

export interface ImportParseResult<T> {
  sheetName: string
  totalRows: number
  skippedExampleRows: number
  validRows: ImportPreviewRow<T>[]
  errorRows: ImportPreviewRow<T>[]
  allRows: ImportPreviewRow<T>[]
  errors: ImportValidationError[]
  fileError: string | null
}

export const EXCEL_IMPORT_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024,
  maxRows: 2000,
}

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  feb: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  may: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  agu: '08',
  agt: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  oktober: '10',
  okt: '10',
  oct: '10',
  november: '11',
  nov: '11',
  desember: '12',
  des: '12',
  dec: '12',
}

export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[()[\].,:/_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function cellToText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) {
    return formatUtcDate(value) ?? ''
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }
  return String(value).trim()
}

export function isBlankRow(row: unknown[]): boolean {
  return row.every((cell) => cellToText(cell) === '')
}

export function isExampleRow(row: unknown[]): boolean {
  return row.some((cell) => {
    const text = cellToText(cell)
    return /^\[?contoh\]?(\s|:|-|$)/i.test(text) || /\[\s*contoh\s*\]/i.test(text)
  })
}

export function isTotalRow(row: unknown[]): boolean {
  const firstNonEmpty = row.map(cellToText).find((v) => v !== '') ?? ''
  return /^(total|grand total|jumlah)$/i.test(firstNonEmpty)
}

export interface HeaderMatchResult {
  headerRowIndex: number
  columnIndex: Record<string, number>
}

/**
 * Finds the header row within the first 10 rows of a sheet by matching known aliases.
 */
export function findHeaderRow(
  rawRows: unknown[][],
  aliasesByKey: Record<string, string[]>,
  minMatchedColumns = 2,
): HeaderMatchResult | null {
  const limit = Math.min(rawRows.length, 10)
  let best: HeaderMatchResult | null = null
  let bestCount = 0

  for (let r = 0; r < limit; r += 1) {
    const row = rawRows[r] ?? []
    const normalizedCells = row.map(normalizeHeader)
    const columnIndex: Record<string, number> = {}
    let matched = 0

    for (const [key, aliases] of Object.entries(aliasesByKey)) {
      const normalizedAliases = aliases.map(normalizeHeader)
      const idx = normalizedCells.findIndex((cell) => cell !== '' && normalizedAliases.includes(cell))
      if (idx !== -1) {
        columnIndex[key] = idx
        matched += 1
      }
    }

    if (matched >= minMatchedColumns && matched > bestCount) {
      best = { headerRowIndex: r, columnIndex }
      bestCount = matched
    }
  }

  return best
}

function countDecimals(num: number): number {
  const text = num.toString().toLowerCase()
  if (text.includes('e')) return 99
  const part = text.split('.')[1]
  return part ? part.length : 0
}

export function parseExcelNumber(
  value: unknown,
  label: string,
  options: {
    required?: boolean
    defaultValue?: number | null
    allowNegative?: boolean
    min?: number
    max?: number
    maxDecimals?: number
  } = {},
): { value: number | null; error: string | null } {
  const {
    required = false,
    defaultValue = null,
    allowNegative = false,
    min,
    max = 999999999999.99,
    maxDecimals = 3,
  } = options

  if (value === null || value === undefined || cellToText(value) === '') {
    if (required) {
      return { value: null, error: `${label} wajib diisi` }
    }
    return { value: defaultValue, error: null }
  }

  let parsed: number
  if (typeof value === 'number') {
    parsed = value
  } else {
    const raw = cellToText(value)
    if (/rp/i.test(raw)) {
      return { value: null, error: `${label} harus berupa angka tanpa "Rp"` }
    }
    if (!/^-?\d+([.,]\d+)?$/.test(raw)) {
      return { value: null, error: `${label} harus berupa angka valid (tanpa Rp/titik ribuan)` }
    }
    parsed = Number(raw.replace(',', '.'))
  }

  if (!Number.isFinite(parsed)) {
    return { value: null, error: `${label} harus berupa angka valid` }
  }
  if (!allowNegative && parsed < 0) {
    return { value: null, error: `${label} tidak boleh negatif` }
  }
  if (min !== undefined && parsed < min) {
    return { value: null, error: `${label} harus minimal ${min}` }
  }
  if (parsed > max) {
    return { value: null, error: `${label} melebihi batas maksimal` }
  }
  if (countDecimals(parsed) > maxDecimals) {
    return { value: null, error: `${label} maksimal ${maxDecimals} angka di belakang koma` }
  }

  return { value: parsed, error: null }
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const dt = new Date(Date.UTC(year, month - 1, day))
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  )
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function formatUtcDate(date: Date): string | null {
  if (Number.isNaN(date.getTime())) return null
  const y = date.getUTCFullYear()
  const m = date.getUTCMonth() + 1
  const d = date.getUTCDate()
  if (!isValidCalendarDate(y, m, d)) return null
  return `${y}-${pad2(m)}-${pad2(d)}`
}

function excelSerialToDate(serial: number): { y: number; m: number; d: number } | null {
  if (!Number.isFinite(serial) || serial < 1) return null
  const adjusted = serial > 60 ? Math.floor(serial) - 1 : Math.floor(serial)
  const dt = new Date(Date.UTC(1899, 11, 31) + adjusted * 86_400_000)
  const y = dt.getUTCFullYear()
  const m = dt.getUTCMonth() + 1
  const d = dt.getUTCDate()
  if (!isValidCalendarDate(y, m, d)) return null
  return { y, m, d }
}

export function parseExcelDate(
  value: unknown,
  label: string,
  options: {
    required?: boolean
    expectedYearMonth?: string
  } = {},
): { value: string | null; error: string | null } {
  const { required = false, expectedYearMonth } = options

  if (value === null || value === undefined || cellToText(value) === '') {
    if (required) {
      return { value: null, error: `${label} wajib diisi (format YYYY-MM-DD)` }
    }
    return { value: null, error: null }
  }

  let isoDate: string | null = null

  if (value instanceof Date) {
    isoDate = formatUtcDate(value)
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = excelSerialToDate(value)
    if (parsed) {
      isoDate = `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`
    }
  } else {
    const raw = cellToText(value)
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw)
    if (isoMatch) {
      const y = Number(isoMatch[1])
      const m = Number(isoMatch[2])
      const d = Number(isoMatch[3])
      if (isValidCalendarDate(y, m, d)) {
        isoDate = `${y}-${pad2(m)}-${pad2(d)}`
      }
    } else {
      const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(raw)
      if (dmyMatch) {
        const d = Number(dmyMatch[1])
        const m = Number(dmyMatch[2])
        const y = Number(dmyMatch[3])
        if (isValidCalendarDate(y, m, d)) {
          isoDate = `${y}-${pad2(m)}-${pad2(d)}`
        }
      }
    }
  }

  if (!isoDate) {
    return { value: null, error: `${label} tidak valid (gunakan format YYYY-MM-DD atau DD/MM/YYYY)` }
  }

  if (expectedYearMonth && isoDate.slice(0, 7) !== expectedYearMonth) {
    return {
      value: null,
      error: `${label} (${isoDate}) tidak cocok dengan periode yang dipilih (${expectedYearMonth})`,
    }
  }

  return { value: isoDate, error: null }
}

export function parseExcelYearMonth(
  value: unknown,
  label: string,
  options: {
    required?: boolean
    expectedYearMonth?: string
  } = {},
): { value: string | null; error: string | null } {
  const { required = false, expectedYearMonth } = options

  if (value === null || value === undefined || cellToText(value) === '') {
    if (required) {
      return { value: null, error: `${label} wajib diisi (format YYYY-MM)` }
    }
    return { value: null, error: null }
  }

  let ym: string | null = null

  if (value instanceof Date) {
    const iso = formatUtcDate(value)
    if (iso) ym = iso.slice(0, 7)
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = excelSerialToDate(value)
    if (parsed) {
      ym = `${parsed.y}-${pad2(parsed.m)}`
    }
  } else {
    const raw = cellToText(value)
    if (YEAR_MONTH_REGEX.test(raw)) {
      ym = raw
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const candidate = raw.slice(0, 7)
      if (YEAR_MONTH_REGEX.test(candidate)) ym = candidate
    } else {
      // Support Indonesian month name like "Oktober 2025" or "Nov 2026"
      const match = /^([a-zA-Z]+)\s+(\d{4})$/.exec(raw)
      if (match) {
        const monthNum = INDONESIAN_MONTHS[match[1].toLowerCase()]
        if (monthNum) {
          ym = `${match[2]}-${monthNum}`
        }
      }
    }
  }

  if (!ym || !YEAR_MONTH_REGEX.test(ym)) {
    return { value: null, error: `${label} tidak valid (gunakan format YYYY-MM, mis. 2026-11)` }
  }

  if (expectedYearMonth && ym !== expectedYearMonth) {
    return {
      value: null,
      error: `${label} (${ym}) tidak cocok dengan periode yang dipilih (${expectedYearMonth})`,
    }
  }

  return { value: ym, error: null }
}

export function validateExcelFile(file: File): string | null {
  const lower = file.name.toLowerCase()
  if (!lower.endsWith('.xlsx')) {
    return 'Format file harus Excel (.xlsx).'
  }
  if (file.size > EXCEL_IMPORT_LIMITS.maxFileBytes) {
    return `Ukuran file melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxFileBytes / (1024 * 1024)} MB.`
  }
  if (file.size === 0) {
    return 'File kosong.'
  }
  return null
}

export function emptyParseResult<T>(sheetName: string, fileError: string): ImportParseResult<T> {
  return {
    sheetName,
    totalRows: 0,
    skippedExampleRows: 0,
    validRows: [],
    errorRows: [],
    allRows: [],
    errors: [],
    fileError,
  }
}
