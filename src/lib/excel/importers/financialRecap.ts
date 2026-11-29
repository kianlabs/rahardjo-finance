import type { DailyFinancialRecapInput } from '../../finance/financialRecapModel'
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

const RECAP_ALIASES: Record<string, string[]> = {
  entryDate: ['tanggal', 'tgl', 'entry date', 'date'],
  omzetMoka: ['omzet moka', 'omset moka', 'moka'],
  tax: ['tax', 'tax moka', 'tax moka pb1', 'pb1'],
  gofood: ['gofood', 'go food'],
  shopeeFood: ['shopee food', 'shopeefood'],
  expenseOperasional: ['operasional', 'oprasional', 'operasional non bahan', 'biaya operasional'],
  expenseListrikAir: ['listrik air', 'listrik/air', 'listrik'],
  expenseWifi: ['my republik', 'wifi', 'myrepublik', 'internet'],
  expensePajak: ['pajak', 'pajak pemilik', 'pajak pemilik pph', 'pph'],
  expenseIuran: ['iuran', 'iuran rt rw sampah donasi', 'iuran rt/rw/sampah/donasi'],
  expenseGaji: ['gaji', 'gaji karyawan part time', 'gaji karyawan/ part time', 'gaji karyawan'],
  expenseSewa: ['sewa tempat', 'sewa'],
  saldoCash: ['saldo uang cash', 'saldo cash', 'uang cash'],
  notes: ['catatan', 'notes', 'keterangan'],
}

export function parseFinancialRecapImport(
  wb: ExcelWorkbook,
  existingDates: ReadonlySet<string>,
): ImportParseResult<DailyFinancialRecapInput> {
  const sheetName = pickDataSheetName(wb, ['Rekapan Keuangan', 'Input Harian', 'Rekapan'])
  if (!sheetName) return emptyParseResult('', 'Workbook tidak memiliki sheet data.')

  const rawRows = sheetToRawRows(wb, sheetName)
  const header = findHeaderRow(rawRows, RECAP_ALIASES, 2)
  if (!header) {
    return emptyParseResult(
      sheetName,
      'Header tabel tidak dikenali. Pastikan minimal ada kolom Tanggal dan Omzet Moka.',
    )
  }

  const col = header.columnIndex
  if (col.entryDate === undefined || col.omzetMoka === undefined) {
    return emptyParseResult(
      sheetName,
      'Kolom wajib "Tanggal" dan "Omzet Moka" harus ada di file Excel.',
    )
  }

  const dataSlice = rawRows.slice(header.headerRowIndex + 1)
  if (dataSlice.length > EXCEL_IMPORT_LIMITS.maxRows) {
    return emptyParseResult(
      sheetName,
      `Jumlah baris melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxRows} baris.`,
    )
  }
  const seenDates = new Set<string>()
  const allRows: ImportPreviewRow<DailyFinancialRecapInput>[] = []
  let skippedExampleRows = 0

  dataSlice.forEach((row, offset) => {
    const rowNumber = header.headerRowIndex + 2 + offset
    if (isBlankRow(row) || isTotalRow(row)) return
    if (isExampleRow(row)) {
      skippedExampleRows += 1
      return
    }

    const dateText = cellToText(row[col.entryDate])
    // Lewati baris subtotal mingguan pada sheet Excel klien (kolom tanggal kosong)
    if (!dateText) return

    const errors: ImportValidationError[] = []
    const dateParsed = parseExcelDate(row[col.entryDate], 'Tanggal', { required: true })
    if (dateParsed.error) {
      errors.push({ rowNumber, column: 'Tanggal', reason: dateParsed.error })
    } else if (dateParsed.value) {
      if (existingDates.has(dateParsed.value)) {
        errors.push({
          rowNumber,
          column: 'Tanggal',
          reason: `Tanggal ${dateParsed.value} sudah tercatat di database`,
        })
      } else if (seenDates.has(dateParsed.value)) {
        errors.push({
          rowNumber,
          column: 'Tanggal',
          reason: `Tanggal ${dateParsed.value} duplikat di dalam file`,
        })
      }
    }

    const numOpt = (idx: number | undefined, label: string, required = false) =>
      parseExcelNumber(idx !== undefined ? row[idx] : undefined, label, {
        required,
        defaultValue: required ? undefined : 0,
        maxDecimals: 2,
      })

    const omzetMoka = numOpt(col.omzetMoka, 'Omzet Moka', true)
    if (omzetMoka.error) errors.push({ rowNumber, column: 'Omzet Moka', reason: omzetMoka.error })

    const tax = numOpt(col.tax, 'Tax')
    if (tax.error) errors.push({ rowNumber, column: 'Tax', reason: tax.error })

    const gofood = numOpt(col.gofood, 'GoFood')
    if (gofood.error) errors.push({ rowNumber, column: 'GoFood', reason: gofood.error })

    const shopeeFood = numOpt(col.shopeeFood, 'Shopee Food')
    if (shopeeFood.error) errors.push({ rowNumber, column: 'Shopee Food', reason: shopeeFood.error })

    const expenseOperasional = numOpt(col.expenseOperasional, 'Operasional')
    if (expenseOperasional.error) errors.push({ rowNumber, column: 'Operasional', reason: expenseOperasional.error })

    const expenseListrikAir = numOpt(col.expenseListrikAir, 'Listrik/Air')
    if (expenseListrikAir.error) errors.push({ rowNumber, column: 'Listrik/Air', reason: expenseListrikAir.error })

    const expenseWifi = numOpt(col.expenseWifi, 'My Republik')
    if (expenseWifi.error) errors.push({ rowNumber, column: 'My Republik', reason: expenseWifi.error })

    const expensePajak = numOpt(col.expensePajak, 'Pajak')
    if (expensePajak.error) errors.push({ rowNumber, column: 'Pajak', reason: expensePajak.error })

    const expenseIuran = numOpt(col.expenseIuran, 'Iuran')
    if (expenseIuran.error) errors.push({ rowNumber, column: 'Iuran', reason: expenseIuran.error })

    const expenseGaji = numOpt(col.expenseGaji, 'Gaji')
    if (expenseGaji.error) errors.push({ rowNumber, column: 'Gaji', reason: expenseGaji.error })

    const expenseSewa = numOpt(col.expenseSewa, 'Sewa Tempat')
    if (expenseSewa.error) errors.push({ rowNumber, column: 'Sewa Tempat', reason: expenseSewa.error })

    const saldoCash = numOpt(col.saldoCash, 'Saldo Uang Cash')
    if (saldoCash.error) errors.push({ rowNumber, column: 'Saldo Uang Cash', reason: saldoCash.error })

    const notes = col.notes !== undefined ? cellToText(row[col.notes]) : ''
    if (notes.length > 500) {
      errors.push({ rowNumber, column: 'Catatan', reason: 'Catatan maksimal 500 karakter' })
    }

    const totalExp =
      (expenseOperasional.value ?? 0) +
      (expenseListrikAir.value ?? 0) +
      (expenseWifi.value ?? 0) +
      (expensePajak.value ?? 0) +
      (expenseIuran.value ?? 0) +
      (expenseGaji.value ?? 0) +
      (expenseSewa.value ?? 0)

    const raw: Record<string, string> = {
      Tanggal: dateParsed.value ?? dateText,
      'Omzet Moka': cellToText(row[col.omzetMoka]),
      GoFood: col.gofood !== undefined ? cellToText(row[col.gofood]) || '0' : '0',
      'Shopee Food': col.shopeeFood !== undefined ? cellToText(row[col.shopeeFood]) || '0' : '0',
      'Total Pengeluaran': String(totalExp),
      'Saldo Cash': col.saldoCash !== undefined ? cellToText(row[col.saldoCash]) || '0' : '0',
    }

    if (errors.length === 0 && dateParsed.value && omzetMoka.value !== null) {
      seenDates.add(dateParsed.value)
      allRows.push({
        rowNumber,
        status: 'valid',
        raw,
        data: {
          entryDate: dateParsed.value,
          omzetMoka: omzetMoka.value,
          tax: tax.value ?? 0,
          gofood: gofood.value ?? 0,
          shopeeFood: shopeeFood.value ?? 0,
          saldoCash: saldoCash.value ?? 0,
          expenseOperasional: expenseOperasional.value ?? 0,
          expenseListrikAir: expenseListrikAir.value ?? 0,
          expenseWifi: expenseWifi.value ?? 0,
          expensePajak: expensePajak.value ?? 0,
          expenseIuran: expenseIuran.value ?? 0,
          expenseGaji: expenseGaji.value ?? 0,
          expenseSewa: expenseSewa.value ?? 0,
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
