import type { MonthlyPurchaseItemOption } from '../../finance/monthlyPurchaseModel'
import {
  isDirectToBarItem,
  type WarehouseStockInput,
} from '../../warehouse/warehouseStockModel'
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
  parseExcelYearMonth,
  type ImportParseResult,
  type ImportPreviewRow,
  type ImportValidationError,
} from '../parseUtils'
import { pickDataSheetName, sheetToRawRows, type ExcelWorkbook } from '../workbook'
import { finalizeResult, lookupItem } from './shared'

const WAREHOUSE_ALIASES: Record<string, string[]> = {
  periodMonth: ['bulan', 'periode', 'periode bulan'],
  itemCode: ['kode barang', 'kode item', 'kode', 'sku'],
  itemName: ['nama barang', 'nama item', 'item', 'barang'],
  openingStock: ['stok awal', 'opening stock', 'saldo awal'],
  stockOut: ['barang keluar', 'stok keluar', 'stock out'],
  unitPrice: ['harga per unit', 'harga satuan', 'unit price'],
  expiryDate: ['tanggal kadaluarsa', 'tgl kadaluarsa', 'kadaluarsa', 'expiry date'],
  supplierName: ['nama pemasok', 'pemasok', 'vendor', 'supplier'],
  notes: ['catatan', 'notes', 'keterangan'],
}

export function parseWarehouseStockImport(
  wb: ExcelWorkbook,
  items: MonthlyPurchaseItemOption[],
  existingItemIds: ReadonlySet<string>,
  expectedYearMonth: string,
): ImportParseResult<WarehouseStockInput> {
  const sheetName = pickDataSheetName(wb, ['Data Stok Gudang', 'Stok Gudang', 'Gudang'])
  if (!sheetName) return emptyParseResult('', 'Workbook tidak memiliki sheet data.')

  const rawRows = sheetToRawRows(wb, sheetName)
  const matched = findHeaderRow(rawRows, WAREHOUSE_ALIASES, 2)
  if (!matched) {
    return emptyParseResult(
      sheetName,
      'Header tidak dikenali. Pastikan kolom Kode/Nama Barang dan Stok Awal tersedia sesuai template.',
    )
  }

  const col = matched.columnIndex
  if (col.itemCode === undefined && col.itemName === undefined) {
    return emptyParseResult(sheetName, 'Kolom wajib "Kode Barang" atau "Nama Barang" harus ada.')
  }
  if (col.openingStock === undefined) {
    return emptyParseResult(sheetName, 'Kolom wajib "Stok Awal" harus ada.')
  }

  const dataSlice = rawRows.slice(matched.headerRowIndex + 1)
  if (dataSlice.length > EXCEL_IMPORT_LIMITS.maxRows) {
    return emptyParseResult(
      sheetName,
      `Jumlah baris melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxRows} baris.`,
    )
  }

  const seenItemIds = new Set<string>()
  const allRows: ImportPreviewRow<WarehouseStockInput>[] = []
  let skippedExampleRows = 0

  dataSlice.forEach((row, idx) => {
    const rowNumber = matched.headerRowIndex + 2 + idx
    if (isBlankRow(row) || isTotalRow(row)) return
    if (isExampleRow(row)) {
      skippedExampleRows += 1
      return
    }

    const errors: ImportValidationError[] = []
    const codeText = col.itemCode !== undefined ? cellToText(row[col.itemCode]) : ''
    const nameText = col.itemName !== undefined ? cellToText(row[col.itemName]) : ''

    const foundItem = lookupItem(items, codeText, nameText)
    if (!codeText && !nameText) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Barang',
        reason: 'Kode Barang atau Nama Barang wajib diisi',
      })
    } else if (!foundItem) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Barang',
        reason: `Barang "${codeText || nameText}" tidak ditemukan di Master Data`,
      })
    } else if (
      isDirectToBarItem({ name: foundItem.name, categoryName: foundItem.categoryName })
    ) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Barang',
        reason: `${foundItem.name} termasuk Buah/Es Batu yang langsung ke Bar (tidak masuk Gudang)`,
      })
    } else if (existingItemIds.has(foundItem.id)) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Barang',
        reason: `Duplikat: ${foundItem.name} sudah memiliki catatan stok gudang bulan ${expectedYearMonth}`,
      })
    } else if (seenItemIds.has(foundItem.id)) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Barang',
        reason: `Duplikat: ${foundItem.name} muncul lebih dari sekali di file ini`,
      })
    }

    if (col.periodMonth !== undefined && cellToText(row[col.periodMonth]) !== '') {
      const ymParsed = parseExcelYearMonth(row[col.periodMonth], 'Bulan', {
        required: false,
        expectedYearMonth,
      })
      if (ymParsed.error) errors.push({ rowNumber, column: 'Bulan', reason: ymParsed.error })
    }

    const openingParsed = parseExcelNumber(row[col.openingStock], 'Stok Awal', {
      required: true,
      allowNegative: true,
      maxDecimals: 3,
    })
    if (openingParsed.error) {
      errors.push({ rowNumber, column: 'Stok Awal', reason: openingParsed.error })
    }

    const stockOutCell = col.stockOut !== undefined ? row[col.stockOut] : ''
    const stockOutParsed = parseExcelNumber(stockOutCell, 'Barang Keluar', {
      defaultValue: 0,
      maxDecimals: 3,
    })
    if (stockOutParsed.error) {
      errors.push({ rowNumber, column: 'Barang Keluar', reason: stockOutParsed.error })
    }

    const unitPriceCell = col.unitPrice !== undefined ? row[col.unitPrice] : ''
    const unitPriceParsed = parseExcelNumber(unitPriceCell, 'Harga per Unit', {
      defaultValue: null,
      maxDecimals: 2,
    })
    if (unitPriceParsed.error) {
      errors.push({ rowNumber, column: 'Harga per Unit', reason: unitPriceParsed.error })
    }

    const expiryCell = col.expiryDate !== undefined ? row[col.expiryDate] : ''
    const expiryParsed = parseExcelDate(expiryCell, 'Tanggal Kadaluarsa', { required: false })
    if (expiryParsed.error) {
      errors.push({ rowNumber, column: 'Tanggal Kadaluarsa', reason: expiryParsed.error })
    }

    const supplierName = col.supplierName !== undefined ? cellToText(row[col.supplierName]) : ''
    const notes = col.notes !== undefined ? cellToText(row[col.notes]) : ''

    if (supplierName.length > 120) {
      errors.push({
        rowNumber,
        column: 'Nama Pemasok',
        reason: 'Nama Pemasok maksimal 120 karakter',
      })
    }
    if (notes.length > 500) {
      errors.push({ rowNumber, column: 'Catatan', reason: 'Catatan maksimal 500 karakter' })
    }

    const raw: Record<string, string> = {
      Barang: foundItem ? `${foundItem.code} · ${foundItem.name}` : codeText || nameText,
      'Stok Awal': cellToText(row[col.openingStock]),
      'Barang Keluar': cellToText(stockOutCell) || '0',
      'Harga per Unit': cellToText(unitPriceCell),
      'Tanggal Kadaluarsa': expiryParsed.value ?? cellToText(expiryCell),
      Pemasok: supplierName,
    }

    if (errors.length === 0 && foundItem && openingParsed.value !== null) {
      seenItemIds.add(foundItem.id)
      allRows.push({
        rowNumber,
        status: 'valid',
        raw,
        data: {
          periodMonth: expectedYearMonth,
          itemId: foundItem.id,
          openingStock: openingParsed.value,
          stockOut: stockOutParsed.value ?? 0,
          unitPrice: unitPriceParsed.value,
          expiryDate: expiryParsed.value ?? '',
          supplierName,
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
