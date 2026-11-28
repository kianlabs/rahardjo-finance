import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import type { MonthlyDailyMatrix, MonthlyItemUsage } from '@/lib/monthly/types'
import {
  summarizeWarehouseStocks,
  type WarehouseStockRow,
} from '@/lib/warehouse/warehouseStockModel'

import type { ExcelCellValue, ExcelSheetSpec } from '../workbook'
import { round3 } from './shared'

/** 3) Gudang -> Sheet "Data Stok Gudang" */
export function buildWarehouseStockExportSheets(
  rows: WarehouseStockRow[],
  yearMonth: string,
): ExcelSheetSpec[] {
  const monthLabel = formatMonthIndonesian(yearMonth)
  const totals = summarizeWarehouseStocks(rows)
  let totalOpening = 0
  let totalIn = 0
  let totalOut = 0
  let totalEnding = 0

  const dataRows: ExcelCellValue[][] = rows.map((row, idx) => {
    totalOpening += row.openingStock
    totalIn += row.stockIn
    totalOut += row.stockOut
    totalEnding += row.endingStock
    return [
      idx + 1,
      row.itemCode,
      row.itemName,
      row.categoryName,
      row.unitSymbol,
      row.openingStock,
      row.stockIn,
      row.stockOut,
      row.endingStock,
      row.status === 'aman' ? 'Aman' : 'Perlu Restock',
      row.unitPrice,
      row.totalValue,
      row.expiryDate ?? '',
      row.supplierName ?? '',
      row.notes ?? '',
    ]
  })

  return [
    {
      name: 'Data Stok Gudang',
      title: 'Data Stok Gudang — Rahardjo Coffee',
      period: `Periode: ${monthLabel} (${yearMonth})`,
      headers: [
        'No',
        'Kode Barang',
        'Nama Barang',
        'Kategori',
        'Satuan',
        'Stok Awal',
        'Barang Masuk',
        'Barang Keluar',
        'Stok Akhir',
        'Status Stok',
        'Harga per Unit',
        'Total Nilai Stok',
        'Tanggal Kadaluarsa',
        'Nama Pemasok',
        'Catatan',
      ],
      rows: dataRows,
      totalRow:
        dataRows.length > 0
          ? [
              '',
              '',
              'TOTAL',
              '',
              '',
              round3(totalOpening),
              round3(totalIn),
              round3(totalOut),
              round3(totalEnding),
              `${totals.safeCount} Aman / ${totals.restockCount} Restock`,
              '',
              totals.totalStockValue,
              '',
              '',
              '',
            ]
          : undefined,
      columnFormats: [
        'number',
        'text',
        'text',
        'text',
        'text',
        'number',
        'number',
        'number',
        'number',
        'text',
        'currency',
        'currency',
        'date',
        'text',
        'text',
      ],
    },
  ]
}

/** 4) Daily Report Shift (Per Bulan, semua hari 1..akhir bulan + Rekap TOTAL) -> Sheet "Daily Report" */
export function buildDailyMonthlyExportSheets(
  matrix: MonthlyDailyMatrix,
  options: {
    ownerName?: string
    items?: MonthlyItemUsage[]
  } = {},
): ExcelSheetSpec[] {
  const monthLabel = formatMonthIndonesian(matrix.yearMonth)
  const dayHeaders = Array.from({ length: matrix.daysInMonth }, (_, i) => String(i + 1))
  const dayTotals = new Array<number>(matrix.daysInMonth).fill(0)
  let sumSold = 0
  let sumCal = 0
  let sumWaste = 0
  let sumTotal = 0

  const dataRows: ExcelCellValue[][] = matrix.rows.map((row, idx) => {
    row.dailySold.forEach((val, dIdx) => {
      dayTotals[dIdx] = round3(dayTotals[dIdx] + val)
    })
    sumSold = round3(sumSold + row.totalSold)
    sumCal = round3(sumCal + row.calibrationQty)
    sumWaste = round3(sumWaste + row.wasteQty)
    sumTotal = round3(sumTotal + row.totalConsumption)

    return [
      idx + 1,
      row.itemCode,
      row.itemName,
      row.unitSymbol,
      ...row.dailySold,
      row.totalSold,
      row.calibrationQty,
      row.wasteQty,
      row.totalConsumption,
    ]
  })

  const headers = [
    'No',
    'Kode Bahan',
    'Nama Bahan Baku',
    'Satuan',
    ...dayHeaders,
    'TOTAL Terjual',
    'Kalibrasi',
    'Rusak',
    'Total Pemakaian',
  ]

  const formats = [
    'number' as const,
    'text' as const,
    'text' as const,
    'text' as const,
    ...dayHeaders.map(() => 'number' as const),
    'number' as const,
    'number' as const,
    'number' as const,
    'number' as const,
  ]

  const sheets: ExcelSheetSpec[] = [
    {
      name: 'Daily Report',
      title: options.ownerName
        ? `Daily Report Shift — ${options.ownerName}`
        : 'Daily Report Shift — Rekap Bulanan',
      period: `Periode: ${monthLabel} (${matrix.yearMonth})`,
      subtitle: `Mencakup seluruh hari 1–${matrix.daysInMonth} dan Rekap TOTAL pemakaian`,
      headers,
      rows: dataRows,
      totalRow:
        dataRows.length > 0
          ? ['', '', 'TOTAL', '', ...dayTotals, sumSold, sumCal, sumWaste, sumTotal]
          : undefined,
      columnFormats: formats,
    },
  ]

  if (options.items && options.items.length > 0) {
    let usageSold = 0
    let usageCal = 0
    let usageWaste = 0
    let usageTotal = 0
    const summaryRows: ExcelCellValue[][] = options.items.map((item, idx) => {
      usageSold = round3(usageSold + item.soldQty)
      usageCal = round3(usageCal + item.calibrationQty)
      usageWaste = round3(usageWaste + item.wasteQty)
      usageTotal = round3(usageTotal + item.totalUsage)
      return [
        idx + 1,
        item.itemCode,
        item.itemName,
        item.categoryName || '-',
        item.unitSymbol,
        item.soldQty,
        item.calibrationQty,
        item.wasteQty,
        item.totalUsage,
        item.monthlyUsageLimit ?? '-',
        item.status,
      ]
    })
    sheets.push({
      name: 'Ringkasan Pemakaian',
      title: 'Ringkasan Pemakaian Bahan Bulanan',
      period: `Periode: ${monthLabel} (${matrix.yearMonth})`,
      headers: [
        'No',
        'Kode Bahan',
        'Nama Bahan Baku',
        'Kategori',
        'Satuan',
        'Terjual',
        'Kalibrasi',
        'Rusak',
        'Total Pemakaian',
        'Batas Bulanan',
        'Status',
      ],
      rows: summaryRows,
      totalRow: ['', '', 'TOTAL', '', '', usageSold, usageCal, usageWaste, usageTotal, '', ''],
      columnFormats: [
        'number',
        'text',
        'text',
        'text',
        'text',
        'number',
        'number',
        'number',
        'number',
        'number',
        'text',
      ],
    })
  }

  return sheets
}
