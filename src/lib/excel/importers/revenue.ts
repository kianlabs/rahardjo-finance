import type { MonthlyRevenueInput } from '../../finance/revenueModel'
import {
  cellToText,
  emptyParseResult,
  EXCEL_IMPORT_LIMITS,
  findHeaderRow,
  isBlankRow,
  isExampleRow,
  isTotalRow,
  parseExcelNumber,
  parseExcelYearMonth,
  type ImportParseResult,
  type ImportPreviewRow,
  type ImportValidationError,
} from '../parseUtils'
import { pickDataSheetName, sheetToRawRows, type ExcelWorkbook } from '../workbook'
import { finalizeResult } from './shared'

const REVENUE_ALIASES: Record<string, string[]> = {
  periodMonth: ['bulan', 'bulan yyyy mm', 'periode', 'periode bulan', 'period month', 'month'],
  omzetMoka: ['omzet moka', 'moka', 'omset moka'],
  tax: ['tax', 'pajak'],
  gofood: ['gofood', 'go food'],
  shopeeFood: ['shopee food', 'shopeefood'],
  notes: ['catatan', 'notes', 'keterangan'],
}

export function parseRevenueImport(
  wb: ExcelWorkbook,
  existingMonths: ReadonlySet<string>,
  expectedYearMonth?: string,
): ImportParseResult<MonthlyRevenueInput> {
  const sheetName = pickDataSheetName(wb, ['Rekapan Bulanan', 'Pendapatan', 'Revenue'])
  if (!sheetName) return emptyParseResult('', 'Workbook tidak memiliki sheet data.')

  const rawRows = sheetToRawRows(wb, sheetName)
  const matched = findHeaderRow(rawRows, REVENUE_ALIASES, 2)
  if (!matched) {
    return emptyParseResult(
      sheetName,
      'Header tidak dikenali. Pastikan kolom Bulan dan Omzet Moka tersedia sesuai template.',
    )
  }

  const col = matched.columnIndex
  if (col.periodMonth === undefined || col.omzetMoka === undefined) {
    return emptyParseResult(
      sheetName,
      'Kolom wajib "Bulan" dan "Omzet Moka" harus ada di file Excel.',
    )
  }

  const dataSlice = rawRows.slice(matched.headerRowIndex + 1)
  if (dataSlice.length > EXCEL_IMPORT_LIMITS.maxRows) {
    return emptyParseResult(
      sheetName,
      `Jumlah baris melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxRows} baris.`,
    )
  }

  const seenMonths = new Set<string>()
  const allRows: ImportPreviewRow<MonthlyRevenueInput>[] = []
  let skippedExampleRows = 0

  dataSlice.forEach((row, idx) => {
    const rowNumber = matched.headerRowIndex + 2 + idx
    if (isBlankRow(row) || isTotalRow(row)) return
    if (isExampleRow(row)) {
      skippedExampleRows += 1
      return
    }

    const errors: ImportValidationError[] = []
    const monthCell = row[col.periodMonth]
    const mokaCell = row[col.omzetMoka]
    const taxCell = col.tax !== undefined ? row[col.tax] : ''
    const gofoodCell = col.gofood !== undefined ? row[col.gofood] : ''
    const shopeeCell = col.shopeeFood !== undefined ? row[col.shopeeFood] : ''
    const notesCell = col.notes !== undefined ? row[col.notes] : ''

    const monthParsed = parseExcelYearMonth(monthCell, 'Bulan', {
      required: true,
      expectedYearMonth,
    })
    if (monthParsed.error) {
      errors.push({ rowNumber, column: 'Bulan', reason: monthParsed.error })
    } else if (monthParsed.value) {
      if (existingMonths.has(monthParsed.value)) {
        errors.push({
          rowNumber,
          column: 'Bulan',
          reason: `Duplikat: pendapatan bulan ${monthParsed.value} sudah tercatat di sistem`,
        })
      } else if (seenMonths.has(monthParsed.value)) {
        errors.push({
          rowNumber,
          column: 'Bulan',
          reason: `Duplikat: bulan ${monthParsed.value} muncul lebih dari sekali di file ini`,
        })
      }
    }

    const mokaParsed = parseExcelNumber(mokaCell, 'Omzet Moka', {
      required: true,
      maxDecimals: 2,
    })
    if (mokaParsed.error) errors.push({ rowNumber, column: 'Omzet Moka', reason: mokaParsed.error })

    const taxParsed = parseExcelNumber(taxCell, 'Tax', { defaultValue: 0, maxDecimals: 2 })
    if (taxParsed.error) errors.push({ rowNumber, column: 'Tax', reason: taxParsed.error })

    const gofoodParsed = parseExcelNumber(gofoodCell, 'GoFood', { defaultValue: 0, maxDecimals: 2 })
    if (gofoodParsed.error) errors.push({ rowNumber, column: 'GoFood', reason: gofoodParsed.error })

    const shopeeParsed = parseExcelNumber(shopeeCell, 'Shopee Food', {
      defaultValue: 0,
      maxDecimals: 2,
    })
    if (shopeeParsed.error) {
      errors.push({ rowNumber, column: 'Shopee Food', reason: shopeeParsed.error })
    }

    const notes = cellToText(notesCell)
    if (notes.length > 500) {
      errors.push({ rowNumber, column: 'Catatan', reason: 'Catatan maksimal 500 karakter' })
    }

    const raw: Record<string, string> = {
      Bulan: monthParsed.value ?? cellToText(monthCell),
      'Omzet Moka': cellToText(mokaCell),
      Tax: cellToText(taxCell) || '0',
      GoFood: cellToText(gofoodCell) || '0',
      'Shopee Food': cellToText(shopeeCell) || '0',
      Catatan: notes,
    }

    if (errors.length === 0 && monthParsed.value && mokaParsed.value !== null) {
      seenMonths.add(monthParsed.value)
      allRows.push({
        rowNumber,
        status: 'valid',
        raw,
        data: {
          periodMonth: monthParsed.value,
          omzetMoka: mokaParsed.value,
          tax: taxParsed.value ?? 0,
          gofood: gofoodParsed.value ?? 0,
          shopeeFood: shopeeParsed.value ?? 0,
          notes,
        },
        errors: [],
      })
    } else {
      allRows.push({ rowNumber, status: 'error', raw, data: null, errors })
    }
  })

  return finalizeResult(sheetName, allRows, skippedExampleRows)
}
