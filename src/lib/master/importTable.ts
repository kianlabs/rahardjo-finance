import { isExampleRow } from '@/lib/excel/parseUtils'
import { cellToText, normalizeKey } from './importCells'
import { IMPORT_DATASETS, IMPORT_LIMITS, type ImportDataset, type RawTable } from './importTypes'

export interface ColumnSpec {
  key: string
  /** Accepted header names, already normalised (lower case, single spaces). */
  headers: string[]
  label: string
  required: boolean
}

export interface TableRow {
  rowNumber: number
  cells: Record<string, unknown>
}

export interface ReadTableResult {
  errors: string[]
  rows: TableRow[]
}

/** Maps a sheet name to a dataset, ignoring case and spacing. Unknown names give null. */
export function matchSheetName(name: string): ImportDataset | null {
  const key = normalizeKey(name)
  return IMPORT_DATASETS.find((dataset) => dataset === key) ?? null
}

function findColumns(header: unknown[], specs: ColumnSpec[]): Map<string, number> {
  const normalized = header.map(normalizeKey)
  const found = new Map<string, number>()
  for (const spec of specs) {
    const index = normalized.findIndex((name) => spec.headers.includes(name))
    if (index >= 0) found.set(spec.key, index)
  }
  return found
}

function isBlankRow(row: unknown[]): boolean {
  return row.every((cell) => cellToText(cell) === undefined)
}

/**
 * Reads a raw table using its header row. Tolerates header case/spacing, extra columns,
 * empty rows and [CONTOH] example rows. Enforces the row limit (counted over non-empty data rows).
 */
export function readTable(table: RawTable, specs: ColumnSpec[]): ReadTableResult {
  const [header, ...body] = table
  if (!header || isBlankRow(header)) {
    return { errors: ['Sheet kosong: baris pertama harus berisi nama kolom.'], rows: [] }
  }
  const columns = findColumns(header, specs)
  const missing = specs.filter((spec) => spec.required && !columns.has(spec.key))
  if (missing.length > 0) {
    const names = missing.map((spec) => spec.label).join(', ')
    return { errors: [`Kolom wajib tidak ditemukan: ${names}.`], rows: [] }
  }

  const rows: TableRow[] = []
  body.forEach((row, index) => {
    if (!Array.isArray(row) || isBlankRow(row) || isExampleRow(row)) return
    const cells: Record<string, unknown> = {}
    for (const [key, columnIndex] of columns) cells[key] = row[columnIndex]
    rows.push({ rowNumber: index + 2, cells })
  })
  if (rows.length > IMPORT_LIMITS.maxRows) {
    const message = `Maksimal ${IMPORT_LIMITS.maxRows} baris data per sheet (ditemukan ${rows.length}).`
    return { errors: [message], rows: [] }
  }
  return { errors: [], rows }
}
