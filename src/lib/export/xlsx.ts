import type { Cell, Sheet, SheetData } from 'write-excel-file/browser'

import { downloadBlob } from './download'
import type { ExportCell, ExportTable } from './tables'

const MAX_SHEET_NAME = 31
const MIN_COLUMN_WIDTH = 8
const MAX_COLUMN_WIDTH = 60
const MAX_FRACTION_DIGITS = 4
const XLSX_FORBIDDEN_NAME_CHARS = /[[\]:*?/\\]/g

/** Excel sheet names: max 31 chars, none of []:*?/\, no leading/trailing apostrophe, not empty. */
export function sanitizeSheetName(name: string, fallback = 'Sheet'): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(XLSX_FORBIDDEN_NAME_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim()
  const limited = cleaned.slice(0, MAX_SHEET_NAME).trim()
  return limited || fallback
}

/** Sanitises every name and makes them unique (case-insensitive) within the 31-char limit. */
export function toSheetNames(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name) => {
    const base = sanitizeSheetName(name)
    let candidate = base
    for (let n = 2; used.has(candidate.toLowerCase()); n += 1) {
      const suffix = ` (${n})`
      candidate = `${base.slice(0, MAX_SHEET_NAME - suffix.length).trim()}${suffix}`
    }
    used.add(candidate.toLowerCase())
    return candidate
  })
}

/** Number format with only as many decimals as the value needs (max 4). */
export function numberFormat(value: number): string {
  if (Number.isInteger(value)) return '#,##0'
  const fraction = String(value).split('.')[1] ?? ''
  const digits = /e/i.test(fraction) ? MAX_FRACTION_DIGITS : Math.min(fraction.length, MAX_FRACTION_DIGITS)
  return `#,##0.${'0'.repeat(Math.max(digits, 1))}`
}

function toCell(value: ExportCell): Cell {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return { value, type: Number, align: 'right', format: numberFormat(value) }
  }
  if (value === null || value === undefined || value === '') return null
  // Plain text cell: never a formula, and "@" stops Excel from guessing a type.
  return { value: String(value), type: String, format: '@' }
}

function cellLength(value: ExportCell): number {
  if (value === null || value === undefined) return 0
  return typeof value === 'number' ? numberFormat(value).length + 2 : String(value).length
}

export function columnWidths(table: ExportTable): { width: number }[] {
  return table.headers.map((header, index) => {
    const longest = table.rows.reduce(
      (max, row) => Math.max(max, cellLength(row[index])),
      header.length,
    )
    return { width: Math.min(Math.max(longest + 2, MIN_COLUMN_WIDTH), MAX_COLUMN_WIDTH) }
  })
}

/** Header row (bold) followed by data rows; numbers stay numbers. */
export function buildSheetData(table: ExportTable): SheetData {
  const header: Cell[] = table.headers.map((text) => ({ value: text, type: String, fontWeight: 'bold' }))
  return [header, ...table.rows.map((row) => row.map(toCell))]
}

export function buildSheets(tables: ExportTable[]): Sheet<Blob>[] {
  const names = toSheetNames(tables.map((table) => table.name))
  return tables.map((table, index) => ({
    data: buildSheetData(table),
    sheet: names[index],
    columns: columnWidths(table),
    stickyRowsCount: 1,
  }))
}

/** Writes one sheet per table to an .xlsx file and downloads it. The writer is loaded on demand. */
export async function downloadXlsx(filename: string, tables: ExportTable[]): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const blob = await writeExcelFile(buildSheets(tables)).toBlob()
  downloadBlob(filename, blob)
}
