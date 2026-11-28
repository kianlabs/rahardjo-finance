import type {
  MonthlyPurchaseInput,
  MonthlyPurchaseItemOption,
} from '../../finance/monthlyPurchaseModel'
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
