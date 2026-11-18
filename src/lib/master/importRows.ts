import type { z } from 'zod'

import { cellToText, nameKey } from './importCells'
import { readTable, type ColumnSpec, type TableRow } from './importTable'
import type { ImportDataset, ImportRowResult, RawTable, SheetImportResult } from './importTypes'

function textFields(row: TableRow): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const [key, value] of Object.entries(row.cells)) {
    const text = cellToText(value)
    if (text !== undefined) fields[key] = text
  }
  return fields
}

/** Messages of a zod error, optionally skipping fields that the caller reports itself. */
export function zodMessages(error: z.ZodError, skipPaths: string[] = []): string[] {
  return error.issues.filter((issue) => !skipPaths.includes(String(issue.path[0]))).map((issue) => issue.message)
}

/** Flags a value that already exists in the catalog or appeared earlier in the file (case-insensitive). */
export function duplicateChecker(existing: Set<string>, label: string) {
  const seen = new Map<string, number>()
  return (value: string | undefined, rowNumber: number): string | null => {
    if (value === undefined) return null
    const key = nameKey(value)
    const firstRow = seen.get(key)
    if (firstRow === undefined) seen.set(key, rowNumber)
    if (existing.has(key)) return `${label} "${value}" sudah ada di data master.`
    if (firstRow !== undefined) return `${label} "${value}" sudah ada di baris ${firstRow} file ini.`
    return null
  }
}

export function toRowResult<T>(row: TableRow, messages: string[], data: T | null): ImportRowResult<T> {
  const unique = [...new Set(messages)]
  return {
    rowNumber: row.rowNumber,
    status: unique.length > 0 ? 'error' : 'ok',
    messages: unique,
    data: unique.length > 0 ? null : data,
    fields: textFields(row),
  }
}

export function toSheetResult<T>(
  dataset: ImportDataset,
  table: RawTable | undefined,
  specs: ColumnSpec[],
  processRows: (rows: TableRow[]) => ImportRowResult<T>[],
): SheetImportResult<T> {
  if (!table) {
    return { dataset, present: false, sheetErrors: [], rows: [], okCount: 0, errorCount: 0, canImport: false }
  }
  const read = readTable(table, specs)
  const rows = read.errors.length > 0 ? [] : processRows(read.rows)
  const okCount = rows.filter((row) => row.status === 'ok').length
  const errorCount = rows.length - okCount
  const canImport = read.errors.length === 0 && rows.length > 0 && errorCount === 0
  return { dataset, present: true, sheetErrors: read.errors, rows, okCount, errorCount, canImport }
}
