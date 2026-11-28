import type { Cell, Sheet, SheetData } from 'write-excel-file/universal'

import { downloadBlob } from '../export/download'
import { sanitizeSheetName, toSheetNames } from '../export/xlsx'
import { checkXlsxZip } from '../master/importZip'
import { EXCEL_IMPORT_LIMITS } from './parseUtils'

export type ExcelCellValue = string | number | null | undefined
export type ExcelColumnFormat = 'text' | 'currency' | 'number' | 'percent' | 'date'

export interface ExcelSheetSpec {
  name: string
  title?: string
  period?: string
  subtitle?: string
  headers: string[]
  rows: ExcelCellValue[][]
  totalRow?: ExcelCellValue[]
  columnFormats?: ExcelColumnFormat[]
  columnWidths?: number[]
}

export interface ExcelWorkbook {
  sheetNames: string[]
  sheets: Record<string, unknown[][]>
}

export class ExcelReadError extends Error {}

const MIN_COL_WIDTH = 10
const MAX_COL_WIDTH = 48
const XLSX_ZIP_SIGNATURE = [0x50, 0x4b] // "PK"

export function formatForColumn(format: ExcelColumnFormat | undefined, value: number): string {
  if (format === 'currency') {
    return Number.isInteger(value) ? '"Rp "#,##0' : '"Rp "#,##0.00'
  }
  if (format === 'percent') {
    return '0.0%'
  }
  if (Number.isInteger(value)) return '#,##0'
  return '#,##0.##'
}

function estimateCellWidth(value: ExcelCellValue, format?: ExcelColumnFormat): number {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') {
    const base = Math.abs(value).toLocaleString('id-ID').length
    return format === 'currency' ? base + 5 : base + 2
  }
  return String(value).length
}

export function computeColumnWidths(spec: ExcelSheetSpec): { width: number }[] {
  return spec.headers.map((header, colIdx) => {
    if (spec.columnWidths && spec.columnWidths[colIdx] !== undefined) {
      return { width: spec.columnWidths[colIdx] }
    }
    const fmt = spec.columnFormats?.[colIdx]
    let maxLen = header.length
    for (const row of spec.rows) {
      const len = estimateCellWidth(row[colIdx], fmt)
      if (len > maxLen) maxLen = len
    }
    if (spec.totalRow) {
      const len = estimateCellWidth(spec.totalRow[colIdx], fmt)
      if (len > maxLen) maxLen = len
    }
    const width = Math.min(Math.max(maxLen + 3, MIN_COL_WIDTH), MAX_COL_WIDTH)
    return { width }
  })
}

function toWriteCell(
  value: ExcelCellValue,
  format: ExcelColumnFormat | undefined,
  bold = false,
): Cell {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return {
      value,
      type: Number,
      align: 'right',
      format: formatForColumn(format, value),
      ...(bold ? { fontWeight: 'bold' as const } : {}),
    }
  }
  // Plain text cell: never evaluated as a formula, and "@" stops Excel from auto-converting.
  return {
    value: String(value),
    type: String,
    format: '@',
    ...(bold ? { fontWeight: 'bold' as const } : {}),
  }
}

export function buildSheetData(spec: ExcelSheetSpec): SheetData {
  const data: SheetData = []

  if (spec.title) {
    data.push([{ value: spec.title, type: String, fontWeight: 'bold', format: '@' }])
  }
  if (spec.period) {
    data.push([{ value: spec.period, type: String, format: '@' }])
  }
  if (spec.subtitle) {
    data.push([{ value: spec.subtitle, type: String, format: '@' }])
  }
  if (data.length > 0) {
    data.push([])
  }

  data.push(
    spec.headers.map((header) => ({
      value: header,
      type: String,
      fontWeight: 'bold' as const,
      format: '@',
    })),
  )

  for (const row of spec.rows) {
    data.push(
      spec.headers.map((_, idx) => toWriteCell(row[idx], spec.columnFormats?.[idx], false)),
    )
  }

  if (spec.totalRow) {
    data.push(
      spec.headers.map((_, idx) =>
        toWriteCell(spec.totalRow?.[idx], spec.columnFormats?.[idx], true),
      ),
    )
  }

  return data
}

export function buildWriteSheets(specs: ExcelSheetSpec[]): Sheet<Blob>[] {
  const names = toSheetNames(specs.map((s) => sanitizeSheetName(s.name)))
  return specs.map((spec, idx) => ({
    data: buildSheetData(spec),
    sheet: names[idx],
    columns: computeColumnWidths(spec),
  }))
}

export async function workbookToBlob(specs: ExcelSheetSpec[]): Promise<Blob> {
  const { default: writeExcelFile } = await import('write-excel-file/universal')
  return writeExcelFile(buildWriteSheets(specs)).toBlob()
}

export async function workbookToArrayBuffer(specs: ExcelSheetSpec[]): Promise<ArrayBuffer> {
  const blob = await workbookToBlob(specs)
  return blob.arrayBuffer()
}

export async function downloadWorkbook(filename: string, sheets: ExcelSheetSpec[]): Promise<void> {
  const safeName = filename.toLowerCase().endsWith('.xlsx') ? filename : `${filename}.xlsx`
  const blob = await workbookToBlob(sheets)
  downloadBlob(safeName, blob)
}

async function assertSafeXlsxBlob(blob: Blob): Promise<void> {
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer())
  if (!XLSX_ZIP_SIGNATURE.every((byte, idx) => head[idx] === byte)) {
    throw new ExcelReadError('File bukan .xlsx yang valid.')
  }
  const zipProblem = await checkXlsxZip(blob)
  if (zipProblem) {
    throw new ExcelReadError(zipProblem)
  }
}

export async function readWorkbookFromBuffer(buffer: ArrayBuffer): Promise<ExcelWorkbook> {
  const blob = new Blob([buffer])
  await assertSafeXlsxBlob(blob)
  const { default: readXlsxFile } = await import('read-excel-file/universal')
  const parsedSheets = await readXlsxFile(buffer)
  const sheetNames: string[] = []
  const sheets = Object.create(null) as Record<string, unknown[][]>
  for (const entry of parsedSheets) {
    sheetNames.push(entry.sheet)
    sheets[entry.sheet] = entry.data
  }
  return { sheetNames, sheets }
}

export async function readWorkbookFromFile(file: File): Promise<ExcelWorkbook> {
  if (file.size > EXCEL_IMPORT_LIMITS.maxFileBytes) {
    throw new ExcelReadError(
      `Ukuran file melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxFileBytes / (1024 * 1024)} MB.`,
    )
  }
  await assertSafeXlsxBlob(file)
  const buffer = await file.arrayBuffer()
  const { default: readXlsxFile } = await import('read-excel-file/universal')
  const parsedSheets = await readXlsxFile(buffer)
  const sheetNames: string[] = []
  const sheets = Object.create(null) as Record<string, unknown[][]>
  for (const entry of parsedSheets) {
    sheetNames.push(entry.sheet)
    sheets[entry.sheet] = entry.data
  }
  return { sheetNames, sheets }
}

export function pickDataSheetName(wb: ExcelWorkbook, preferredNames: string[] = []): string | null {
  if (wb.sheetNames.length === 0) return null
  const normalizedPreferred = preferredNames.map((n) => n.trim().toLowerCase())
  for (const pref of normalizedPreferred) {
    const found = wb.sheetNames.find((name) => name.trim().toLowerCase() === pref)
    if (found) return found
  }
  const nonGuide = wb.sheetNames.find((name) => {
    const lower = name.trim().toLowerCase()
    return lower !== 'petunjuk' && lower !== 'panduan' && lower !== 'readme'
  })
  return nonGuide ?? wb.sheetNames[0] ?? null
}

export function sheetToRawRows(wb: ExcelWorkbook, sheetName: string): unknown[][] {
  return wb.sheets[sheetName] ?? []
}
