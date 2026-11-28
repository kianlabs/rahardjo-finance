import type { ExpenseCategoryRow } from '../../finance/api'
import {
  cellToText,
  emptyParseResult,
  EXCEL_IMPORT_LIMITS,
  findHeaderRow,
  isBlankRow,
  isExampleRow,
  isTotalRow,
  parseExcelDate,
  parseExcelNumber,
  type ImportParseResult,
  type ImportPreviewRow,
  type ImportValidationError,
} from '../parseUtils'
import { pickDataSheetName, sheetToRawRows, type ExcelWorkbook } from '../workbook'
import { finalizeResult } from './shared'

export interface PnlExpenseImportRecord {
  categoryId: string
  categoryName: string
  expenseDate: string
  amount: number
  paymentReference: string
  notes: string
}

const PNL_EXPENSE_ALIASES: Record<string, string[]> = {
  expenseDate: ['tanggal', 'tgl', 'tanggal pengeluaran', 'date'],
  category: ['kategori pengeluaran', 'kategori', 'category', 'komponen'],
  amount: ['nominal', 'jumlah', 'nilai', 'amount', 'biaya'],
  paymentReference: ['referensi pembayaran', 'referensi', 'no bukti', 'reference'],
  notes: ['catatan', 'keterangan', 'notes'],
}

export function parsePnlExpenseImport(
  wb: ExcelWorkbook,
  categories: ExpenseCategoryRow[],
  expectedYearMonth: string,
): ImportParseResult<PnlExpenseImportRecord> {
  const sheetName = pickDataSheetName(wb, ['Pengeluaran Laba Rugi', 'Pengeluaran', 'Laba Rugi'])
  if (!sheetName) return emptyParseResult('', 'Workbook tidak memiliki sheet data.')

  const rawRows = sheetToRawRows(wb, sheetName)
  const matched = findHeaderRow(rawRows, PNL_EXPENSE_ALIASES, 3)
  if (!matched) {
    return emptyParseResult(
      sheetName,
      'Header tidak dikenali. Pastikan kolom Tanggal, Kategori Pengeluaran, dan Nominal tersedia sesuai template.',
    )
  }

  const col = matched.columnIndex
  if (col.expenseDate === undefined || col.category === undefined || col.amount === undefined) {
    return emptyParseResult(
      sheetName,
      'Kolom wajib "Tanggal", "Kategori Pengeluaran", dan "Nominal" harus ada.',
    )
  }

  const dataSlice = rawRows.slice(matched.headerRowIndex + 1)
  if (dataSlice.length > EXCEL_IMPORT_LIMITS.maxRows) {
    return emptyParseResult(
      sheetName,
      `Jumlah baris melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxRows} baris.`,
    )
  }

  const activeCategories = categories.filter((c) => c.isActive)
  const allRows: ImportPreviewRow<PnlExpenseImportRecord>[] = []
  let skippedExampleRows = 0

  dataSlice.forEach((row, idx) => {
    const rowNumber = matched.headerRowIndex + 2 + idx
    if (isBlankRow(row) || isTotalRow(row)) return
    if (isExampleRow(row)) {
      skippedExampleRows += 1
      return
    }

    const errors: ImportValidationError[] = []

    const dateParsed = parseExcelDate(row[col.expenseDate], 'Tanggal', {
      required: true,
      expectedYearMonth,
    })
    if (dateParsed.error) {
      errors.push({ rowNumber, column: 'Tanggal', reason: dateParsed.error })
    }

    const catText = cellToText(row[col.category])
    const foundCat = activeCategories.find(
      (c) => c.name.trim().toLowerCase() === catText.toLowerCase(),
    )
    if (!catText) {
      errors.push({
        rowNumber,
        column: 'Kategori Pengeluaran',
        reason: 'Kategori Pengeluaran wajib diisi',
      })
    } else if (!foundCat) {
      errors.push({
        rowNumber,
        column: 'Kategori Pengeluaran',
        reason: `Kategori "${catText}" tidak ditemukan di daftar kategori pengeluaran aktif`,
      })
    }

    const amountParsed = parseExcelNumber(row[col.amount], 'Nominal', {
      required: true,
      min: 0.01,
      maxDecimals: 2,
    })
    if (amountParsed.error) {
      errors.push({ rowNumber, column: 'Nominal', reason: amountParsed.error })
    }

    const paymentReference =
      col.paymentReference !== undefined ? cellToText(row[col.paymentReference]) : ''
    const notes = col.notes !== undefined ? cellToText(row[col.notes]) : ''

    if (paymentReference.length > 100) {
      errors.push({
        rowNumber,
        column: 'Referensi Pembayaran',
        reason: 'Referensi Pembayaran maksimal 100 karakter',
      })
    }
    if (notes.length > 500) {
      errors.push({ rowNumber, column: 'Catatan', reason: 'Catatan maksimal 500 karakter' })
    }

    const raw: Record<string, string> = {
      Tanggal: dateParsed.value ?? cellToText(row[col.expenseDate]),
      Kategori: foundCat ? foundCat.name : catText,
      Nominal: cellToText(row[col.amount]),
      Referensi: paymentReference,
      Catatan: notes,
    }

    if (errors.length === 0 && dateParsed.value && foundCat && amountParsed.value !== null) {
      allRows.push({
        rowNumber,
        status: 'valid',
        raw,
        data: {
          categoryId: foundCat.id,
          categoryName: foundCat.name,
          expenseDate: dateParsed.value,
          amount: amountParsed.value,
          paymentReference,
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
