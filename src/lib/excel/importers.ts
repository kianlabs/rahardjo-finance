import {
  createShiftReportDraft,
  fetchShiftReport,
  fetchShiftReportLines,
  saveShiftReportDraft,
  type ActiveItemWithUnit,
  type ShiftRow,
} from '../data/shiftReports'
import { createExpense, type ExpenseCategoryRow } from '../finance/api'
import {
  createMonthlyPurchase,
  type MonthlyPurchaseInput,
  type MonthlyPurchaseItemOption,
} from '../finance/monthlyPurchase'
import {
  createMonthlyRevenue,
  type MonthlyRevenueInput,
} from '../finance/revenue'
import { calcClosing, type ShiftLineInput } from '../shift/calc'
import {
  createWarehouseStock,
  isDirectToBarItem,
  type WarehouseStockInput,
} from '../warehouse/warehouseStock'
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
} from './parseUtils'
import { pickDataSheetName, sheetToRawRows, type ExcelWorkbook } from './workbook'

export interface ImportExecutionSummary {
  savedCount: number
  failedCount: number
  failures: { rowNumber: number; reason: string }[]
}

function finalizeResult<T>(
  sheetName: string,
  allRows: ImportPreviewRow<T>[],
  skippedExampleRows: number,
): ImportParseResult<T> {
  const validRows = allRows.filter((r) => r.status === 'valid')
  const errorRows = allRows.filter((r) => r.status === 'error')
  const errors = errorRows.flatMap((r) => r.errors)
  return {
    sheetName,
    totalRows: allRows.length,
    skippedExampleRows,
    validRows,
    errorRows,
    allRows,
    errors,
    fileError: null,
  }
}

function lookupItem<T extends { id: string; code: string; name: string }>(
  items: T[],
  codeText: string,
  nameText: string,
): T | null {
  const codeNorm = codeText.trim().toLowerCase()
  const nameNorm = nameText.trim().toLowerCase()
  if (codeNorm) {
    const byCode = items.find((i) => i.code.trim().toLowerCase() === codeNorm)
    if (byCode) return byCode
  }
  if (nameNorm) {
    const byName = items.find((i) => i.name.trim().toLowerCase() === nameNorm)
    if (byName) return byName
  }
  if (codeNorm) {
    const byNameFallback = items.find((i) => i.name.trim().toLowerCase() === codeNorm)
    if (byNameFallback) return byNameFallback
  }
  return null
}

function resolveShift(shifts: ShiftRow[], raw: string): ShiftRow | null {
  const norm = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!norm) return null
  for (const s of shifts) {
    if (s.code.toLowerCase() === norm || s.name.toLowerCase() === norm) return s
  }
  if (/^(1|shift\s*1|shift_1|pagi)$/i.test(norm)) {
    return shifts.find((s) => s.code === 'SHIFT_1') ?? shifts[0] ?? null
  }
  if (/^(2|shift\s*2|shift_2|sore|malam)$/i.test(norm)) {
    return shifts.find((s) => s.code === 'SHIFT_2') ?? shifts[1] ?? null
  }
  return null
}

// ============================================================================
// 1) REVENUE BULANAN
// ============================================================================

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

export async function commitRevenueImport(
  validRows: ImportPreviewRow<MonthlyRevenueInput>[],
): Promise<ImportExecutionSummary> {
  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const row of validRows) {
    if (!row.data) continue
    const res = await createMonthlyRevenue(row.data)
    if (res.success) {
      savedCount += 1
    } else {
      failures.push({ rowNumber: row.rowNumber, reason: res.error || 'Gagal menyimpan baris.' })
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}

// ============================================================================
// 2) BELANJA BULANAN
// ============================================================================

const PURCHASE_ALIASES: Record<string, string[]> = {
  periodMonth: ['bulan', 'periode', 'periode bulan', 'bulan yyyy mm'],
  itemCode: ['kode item', 'kode barang', 'kode', 'sku'],
  itemName: ['nama item', 'nama barang', 'item', 'bahan', 'nama bahan'],
  qtyProduct: ['qty product', 'kemasan', 'ukuran'],
  plannedQty: ['rencana pembelian', 'rencana', 'qty rencana', 'planned qty'],
  unitPrice: ['harga satuan', 'harga per unit', 'unit price'],
  cost: ['cost', 'biaya aktual', 'total cost'],
  actualQty: ['realisasi pembelian', 'realisasi', 'qty realisasi', 'actual qty'],
  transactionDate: ['tanggal transaksi', 'tgl transaksi', 'tanggal', 'date'],
  vendor: ['vendor', 'pemasok', 'supplier'],
  paidBy: ['paid by', 'dibayar oleh', 'pembayar'],
  notes: ['catatan', 'notes', 'keterangan'],
}

export function parseMonthlyPurchaseImport(
  wb: ExcelWorkbook,
  items: MonthlyPurchaseItemOption[],
  expectedYearMonth: string,
): ImportParseResult<MonthlyPurchaseInput> {
  const sheetName = pickDataSheetName(wb, ['Budget 2026', 'Belanja Bulanan', 'Belanja'])
  if (!sheetName) return emptyParseResult('', 'Workbook tidak memiliki sheet data.')

  const rawRows = sheetToRawRows(wb, sheetName)
  const matched = findHeaderRow(rawRows, PURCHASE_ALIASES, 3)
  if (!matched) {
    return emptyParseResult(
      sheetName,
      'Header tidak dikenali. Pastikan kolom Kode/Nama Item, Rencana Pembelian, Cost, dan Realisasi Pembelian tersedia sesuai template.',
    )
  }

  const col = matched.columnIndex
  if (col.itemCode === undefined && col.itemName === undefined) {
    return emptyParseResult(sheetName, 'Kolom wajib "Kode Item" atau "Nama Item" harus ada.')
  }
  if (col.plannedQty === undefined || col.actualQty === undefined || col.cost === undefined) {
    return emptyParseResult(
      sheetName,
      'Kolom wajib "Rencana Pembelian", "Realisasi Pembelian", dan "Cost" harus ada.',
    )
  }

  const dataSlice = rawRows.slice(matched.headerRowIndex + 1)
  if (dataSlice.length > EXCEL_IMPORT_LIMITS.maxRows) {
    return emptyParseResult(
      sheetName,
      `Jumlah baris melebihi batas maksimal ${EXCEL_IMPORT_LIMITS.maxRows} baris.`,
    )
  }

  const allRows: ImportPreviewRow<MonthlyPurchaseInput>[] = []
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
      errors.push({ rowNumber, column: 'Kode/Nama Item', reason: 'Kode Item atau Nama Item wajib diisi' })
    } else if (!foundItem) {
      errors.push({
        rowNumber,
        column: 'Kode/Nama Item',
        reason: `Item "${codeText || nameText}" tidak ditemukan di Master Data`,
      })
    }

    let periodMonth = expectedYearMonth
    if (col.periodMonth !== undefined && cellToText(row[col.periodMonth]) !== '') {
      const ymParsed = parseExcelYearMonth(row[col.periodMonth], 'Bulan', {
        required: false,
        expectedYearMonth,
      })
      if (ymParsed.error) {
        errors.push({ rowNumber, column: 'Bulan', reason: ymParsed.error })
      } else if (ymParsed.value) {
        periodMonth = ymParsed.value
      }
    }

    const plannedParsed = parseExcelNumber(row[col.plannedQty], 'Rencana Pembelian', {
      required: true,
      maxDecimals: 3,
    })
    if (plannedParsed.error) {
      errors.push({ rowNumber, column: 'Rencana Pembelian', reason: plannedParsed.error })
    }

    const unitPriceCell = col.unitPrice !== undefined ? row[col.unitPrice] : ''
    const unitPriceParsed = parseExcelNumber(unitPriceCell, 'Harga Satuan', {
      required: false,
      defaultValue: null,
      maxDecimals: 2,
    })
    if (unitPriceParsed.error) {
      errors.push({ rowNumber, column: 'Harga Satuan', reason: unitPriceParsed.error })
    }

    const costParsed = parseExcelNumber(row[col.cost], 'Cost', {
      required: true,
      maxDecimals: 2,
    })
    if (costParsed.error) {
      errors.push({ rowNumber, column: 'Cost', reason: costParsed.error })
    }

    const actualParsed = parseExcelNumber(row[col.actualQty], 'Realisasi Pembelian', {
      required: true,
      maxDecimals: 3,
    })
    if (actualParsed.error) {
      errors.push({ rowNumber, column: 'Realisasi Pembelian', reason: actualParsed.error })
    }

    const txDateCell = col.transactionDate !== undefined ? row[col.transactionDate] : ''
    const txDateParsed = parseExcelDate(txDateCell, 'Tanggal Transaksi', {
      required: false,
      expectedYearMonth,
    })
    if (txDateParsed.error) {
      errors.push({ rowNumber, column: 'Tanggal Transaksi', reason: txDateParsed.error })
    }

    const qtyProduct = col.qtyProduct !== undefined ? cellToText(row[col.qtyProduct]) : ''
    const vendor = col.vendor !== undefined ? cellToText(row[col.vendor]) : ''
    const paidBy = col.paidBy !== undefined ? cellToText(row[col.paidBy]) : ''
    const notes = col.notes !== undefined ? cellToText(row[col.notes]) : ''

    if (qtyProduct.length > 100) {
      errors.push({
        rowNumber,
        column: 'QTY Product',
        reason: 'QTY Product maksimal 100 karakter',
      })
    }
    if (vendor.length > 120) {
      errors.push({ rowNumber, column: 'Vendor', reason: 'Vendor maksimal 120 karakter' })
    }
    if (paidBy.length > 120) {
      errors.push({ rowNumber, column: 'Paid by', reason: 'Paid by maksimal 120 karakter' })
    }
    if (notes.length > 500) {
      errors.push({ rowNumber, column: 'Catatan', reason: 'Catatan maksimal 500 karakter' })
    }

    const raw: Record<string, string> = {
      Item: foundItem ? `${foundItem.code} · ${foundItem.name}` : codeText || nameText,
      'Rencana Pembelian': cellToText(row[col.plannedQty]),
      'Harga Satuan': cellToText(unitPriceCell),
      Cost: cellToText(row[col.cost]),
      'Realisasi Pembelian': cellToText(row[col.actualQty]),
      'Tanggal Transaksi': txDateParsed.value ?? cellToText(txDateCell),
      Vendor: vendor,
    }

    if (
      errors.length === 0 &&
      foundItem &&
      plannedParsed.value !== null &&
      costParsed.value !== null &&
      actualParsed.value !== null
    ) {
      allRows.push({
        rowNumber,
        status: 'valid',
        raw,
        data: {
          periodMonth,
          itemId: foundItem.id,
          qtyProduct,
          plannedQty: plannedParsed.value,
          unitPrice: unitPriceParsed.value,
          cost: costParsed.value,
          actualQty: actualParsed.value,
          transactionDate: txDateParsed.value ?? '',
          vendor,
          paidBy,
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

export async function commitMonthlyPurchaseImport(
  validRows: ImportPreviewRow<MonthlyPurchaseInput>[],
): Promise<ImportExecutionSummary> {
  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const row of validRows) {
    if (!row.data) continue
    const res = await createMonthlyPurchase(row.data)
    if (res.success) {
      savedCount += 1
    } else {
      failures.push({ rowNumber: row.rowNumber, reason: res.error || 'Gagal menyimpan baris.' })
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}

// ============================================================================
// 3) GUDANG (DATA STOK GUDANG)
// ============================================================================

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

export async function commitWarehouseStockImport(
  validRows: ImportPreviewRow<WarehouseStockInput>[],
): Promise<ImportExecutionSummary> {
  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const row of validRows) {
    if (!row.data) continue
    const res = await createWarehouseStock(row.data)
    if (res.success) {
      savedCount += 1
    } else {
      failures.push({ rowNumber: row.rowNumber, reason: res.error || 'Gagal menyimpan baris.' })
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}

// ============================================================================
// 4) DAILY REPORT SHIFT
// ============================================================================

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

export async function commitDailyShiftImport(
  validRows: ImportPreviewRow<DailyShiftImportRecord>[],
  userId: string,
  activeItems: ActiveItemWithUnit[],
): Promise<ImportExecutionSummary> {
  const groups = new Map<string, ImportPreviewRow<DailyShiftImportRecord>[]>()
  for (const row of validRows) {
    if (!row.data) continue
    const key = `${row.data.reportDate}|${row.data.shiftId}`
    const list = groups.get(key) ?? []
    list.push(row)
    groups.set(key, list)
  }

  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const groupRows of groups.values()) {
    const first = groupRows[0]?.data
    if (!first) continue

    const existing = await fetchShiftReport(first.reportDate, first.shiftId)
    if (existing.error) {
      groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason: existing.error! }))
      continue
    }

    let report = existing.data
    if (report && report.status !== 'DRAFT') {
      const reason = `Laporan ${first.reportDate} (${first.shiftCode}) sudah berstatus ${report.status} dan tidak bisa ditimpa.`
      groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason }))
      continue
    }

    if (!report) {
      const created = await createShiftReportDraft({
        reportDate: first.reportDate,
        shiftId: first.shiftId,
        userId,
        activeItems,
      })
      if (created.error || !created.data) {
        const reason = created.error || 'Gagal membuat draf laporan shift.'
        groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason }))
        continue
      }
      report = created.data
    }

    const existingLinesRes = await fetchShiftReportLines(report.id)
    const existingByItem = new Map(
      (existingLinesRes.data ?? []).map((line) => [line.item_id, line]),
    )

    const linesToSave: ShiftLineInput[] = groupRows
      .filter((r): r is ImportPreviewRow<DailyShiftImportRecord> & { data: DailyShiftImportRecord } => Boolean(r.data))
      .map((r) => {
        const d = r.data
        const prev = existingByItem.get(d.itemId)
        const opening = d.openingQty > 0 ? d.openingQty : Number(prev?.opening_qty ?? 0)
        const partial = {
          opening_qty: opening,
          incoming_1_qty: d.incomingQty,
          incoming_2_qty: 0,
          sold_qty: d.soldQty,
          calibration_qty: d.calibrationQty,
          waste_qty: d.wasteQty,
        }
        const base: ShiftLineInput = {
          item_id: d.itemId,
          item_code: d.itemCode,
          item_name: d.itemName,
          unit_symbol: '',
          ...partial,
          waste_reason: d.wasteReason || null,
          closing_qty: calcClosing(partial),
        }
        return base
      })

    const saveRes = await saveShiftReportDraft({
      reportId: report.id,
      notes: report.notes,
      lines: linesToSave,
    })

    if (saveRes.error) {
      groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason: saveRes.error! }))
    } else {
      savedCount += groupRows.length
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}

// ============================================================================
// 5) HPP & LABA RUGI (PENGELUARAN TIDAK LANGSUNG)
// ============================================================================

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

export async function commitPnlExpenseImport(
  validRows: ImportPreviewRow<PnlExpenseImportRecord>[],
): Promise<ImportExecutionSummary> {
  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const row of validRows) {
    if (!row.data) continue
    const res = await createExpense({
      categoryId: row.data.categoryId,
      expenseDate: row.data.expenseDate,
      amount: row.data.amount,
      paymentReference: row.data.paymentReference,
      notes: row.data.notes,
    })
    if (res.success) {
      savedCount += 1
    } else {
      failures.push({ rowNumber: row.rowNumber, reason: res.error || 'Gagal menyimpan baris.' })
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}
