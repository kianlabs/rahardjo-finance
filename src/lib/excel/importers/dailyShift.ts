import type { ActiveItemWithUnit, ShiftRow } from '../../shift/calc'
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
import { finalizeResult, lookupItem, resolveShift } from './shared'

export interface DailyShiftImportRecord {
  reportDate: string
  shiftId: string
  shiftCode: string
  itemId: string
  itemCode: string
  itemName: string
  openingQty: number
  incomingQty: number
  soldQty: number
  calibrationQty: number
  wasteQty: number
  wasteReason: string
}

const DAILY_SHIFT_ALIASES: Record<string, string[]> = {
  reportDate: ['tanggal', 'tgl', 'report date', 'date'],
  shift: ['shift', 'kode shift'],
  itemCode: ['kode bahan', 'kode item', 'kode'],
  itemName: ['nama bahan', 'nama bahan baku', 'nama item', 'item', 'bahan'],
  openingQty: ['open', 'stok awal', 'opening'],
  incomingQty: ['masuk', 'in', 'stok masuk', 'incoming'],
  soldQty: ['terjual sold', 'terjual', 'sold'],
  calibrationQty: ['kalibrasi', 'calibration'],
  wasteQty: ['rusak', 'waste', 'rusak kedaluwarsa'],
  wasteReason: ['alasan rusak', 'waste reason', 'catatan rusak'],
}

export function parseDailyShiftImport(
  wb: ExcelWorkbook,
  items: ActiveItemWithUnit[],
  shifts: ShiftRow[],
  expectedYearMonth: string,
): ImportParseResult<DailyShiftImportRecord> {
  const sheetName = pickDataSheetName(wb, ['Daily Report', 'Laporan Shift', 'Shift'])
  if (!sheetName) return emptyParseResult('', 'Workbook tidak memiliki sheet data.')

  const rawRows = sheetToRawRows(wb, sheetName)
  const matched = findHeaderRow(rawRows, DAILY_SHIFT_ALIASES, 3)
  if (!matched) {
    return emptyParseResult(
      sheetName,
      'Header tidak dikenali. Pastikan kolom Tanggal, Shift, dan Kode/Nama Bahan tersedia sesuai template.',
    )
  }

  const col = matched.columnIndex
  if (col.reportDate === undefined || col.shift === undefined) {
    return emptyParseResult(sheetName, 'Kolom wajib "Tanggal" dan "Shift" harus ada.')
  }
  if (col.itemCode === undefined && col.itemName === undefined) {
    return emptyParseResult(sheetName, 'Kolom wajib "Kode Bahan" atau "Nama Bahan" harus ada.')
  }

  const dataSlice = rawRows.slice(matched.headerRowIndex + 1)
  if (dataSlice.length > EXCEL_IMPORT_LIMITS.maxRows) {
    return emptyParseResult(
      sheetName,
      `Jumlah baris melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxRows} baris.`,
    )
  }

  const seenKeys = new Set<string>()
  const allRows: ImportPreviewRow<DailyShiftImportRecord>[] = []
  let skippedExampleRows = 0

  dataSlice.forEach((row, idx) => {
    const rowNumber = matched.headerRowIndex + 2 + idx
    if (isBlankRow(row) || isTotalRow(row)) return
    if (isExampleRow(row)) {
      skippedExampleRows += 1
      return
    }

    const errors: ImportValidationError[] = []

    const dateParsed = parseExcelDate(row[col.reportDate], 'Tanggal', {
      required: true,
      expectedYearMonth,
    })
    if (dateParsed.error) {
      errors.push({ rowNumber, column: 'Tanggal', reason: dateParsed.error })
    }

    const shiftRaw = cellToText(row[col.shift])
    const foundShift = resolveShift(shifts, shiftRaw)
    if (!shiftRaw) {
      errors.push({ rowNumber, column: 'Shift', reason: 'Shift wajib diisi (SHIFT_1 atau SHIFT_2)' })
    } else if (!foundShift) {
      errors.push({
        rowNumber,
        column: 'Shift',
        reason: `Shift "${shiftRaw}" tidak dikenali (gunakan SHIFT_1 atau SHIFT_2)`,
      })
    }

    const codeText = col.itemCode !== undefined ? cellToText(row[col.itemCode]) : ''
    const nameText = col.itemName !== undefined ? cellToText(row[col.itemName]) : ''
    const foundItem = lookupItem(items, codeText, nameText)
    if (!codeText && !nameText) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Bahan',
        reason: 'Kode Bahan atau Nama Bahan wajib diisi',
      })
    } else if (!foundItem) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Bahan',
        reason: `Bahan "${codeText || nameText}" tidak ditemukan di Master Data aktif`,
      })
    }

    if (dateParsed.value && foundShift && foundItem) {
      const key = `${dateParsed.value}|${foundShift.id}|${foundItem.id}`
      if (seenKeys.has(key)) {
        errors.push({
          rowNumber,
          column: 'Kode/Nama Bahan',
          reason: `Duplikat: ${foundItem.name} pada ${dateParsed.value} (${foundShift.code}) muncul lebih dari sekali`,
        })
      }
    }

    const openCell = col.openingQty !== undefined ? row[col.openingQty] : ''
    const openParsed = parseExcelNumber(openCell, 'Open', { defaultValue: 0, maxDecimals: 3 })
    if (openParsed.error) errors.push({ rowNumber, column: 'Open', reason: openParsed.error })

    const inCell = col.incomingQty !== undefined ? row[col.incomingQty] : ''
    const inParsed = parseExcelNumber(inCell, 'Masuk', { defaultValue: 0, maxDecimals: 3 })
    if (inParsed.error) errors.push({ rowNumber, column: 'Masuk', reason: inParsed.error })

    const soldCell = col.soldQty !== undefined ? row[col.soldQty] : ''
    const soldParsed = parseExcelNumber(soldCell, 'Terjual (Sold)', {
      defaultValue: 0,
      maxDecimals: 3,
    })
    if (soldParsed.error) {
      errors.push({ rowNumber, column: 'Terjual (Sold)', reason: soldParsed.error })
    }

    const calCell = col.calibrationQty !== undefined ? row[col.calibrationQty] : ''
    const calParsed = parseExcelNumber(calCell, 'Kalibrasi', { defaultValue: 0, maxDecimals: 3 })
    if (calParsed.error) errors.push({ rowNumber, column: 'Kalibrasi', reason: calParsed.error })

    const wasteCell = col.wasteQty !== undefined ? row[col.wasteQty] : ''
    const wasteParsed = parseExcelNumber(wasteCell, 'Rusak', { defaultValue: 0, maxDecimals: 3 })
    if (wasteParsed.error) errors.push({ rowNumber, column: 'Rusak', reason: wasteParsed.error })

    const wasteReason = col.wasteReason !== undefined ? cellToText(row[col.wasteReason]) : ''

    const raw: Record<string, string> = {
      Tanggal: dateParsed.value ?? cellToText(row[col.reportDate]),
      Shift: foundShift ? foundShift.code : shiftRaw,
      Bahan: foundItem ? `${foundItem.code} · ${foundItem.name}` : codeText || nameText,
      Open: cellToText(openCell) || '0',
      Masuk: cellToText(inCell) || '0',
      Terjual: cellToText(soldCell) || '0',
      Kalibrasi: cellToText(calCell) || '0',
      Rusak: cellToText(wasteCell) || '0',
    }

    if (errors.length === 0 && dateParsed.value && foundShift && foundItem) {
      seenKeys.add(`${dateParsed.value}|${foundShift.id}|${foundItem.id}`)
      allRows.push({
        rowNumber,
        status: 'valid',
        raw,
        data: {
          reportDate: dateParsed.value,
          shiftId: foundShift.id,
          shiftCode: foundShift.code,
          itemId: foundItem.id,
          itemCode: foundItem.code,
          itemName: foundItem.name,
          openingQty: openParsed.value ?? 0,
          incomingQty: inParsed.value ?? 0,
          soldQty: soldParsed.value ?? 0,
          calibrationQty: calParsed.value ?? 0,
          wasteQty: wasteParsed.value ?? 0,
          wasteReason,
        },
        errors: [],
      })
    } else {
      allRows.push({ rowNumber, status: 'error', raw, data: null, errors })
    }
  })

  return finalizeResult(sheetName, allRows, skippedExampleRows)
}
