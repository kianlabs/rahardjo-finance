import { buildPnlStatement, type ExpenseLine } from '@/components/finance/pnlStatement'
import { netProfit, type PnlView } from '../finance/calc'
import { summarizeMonthlyPurchases, type MonthlyPurchaseRow } from '../finance/monthlyPurchase'
import type { MonthlyRevenueRow } from '../finance/revenue'
import { formatMonthIndonesian } from '../monthly/dateUtils'
import type { MonthlyDailyMatrix, MonthlyItemUsage } from '../monthly/types'
import { summarizeWarehouseStocks, type WarehouseStockRow } from '../warehouse/warehouseStock'
import type { ExcelCellValue, ExcelSheetSpec } from './workbook'

function round2(n: number): number {
  const val = Math.round((n + Number.EPSILON) * 100) / 100
  return Object.is(val, -0) ? 0 : val
}

function round3(n: number): number {
  const val = Math.round((n + Number.EPSILON) * 1000) / 1000
  return Object.is(val, -0) ? 0 : val
}

function formatRateLabel(rate: number | null, fallbackPct: string): string {
  if (rate === null) return `${fallbackPct} (belum diatur)`
  return `${(rate * 100).toFixed(1)}%`
}

/** 1) Revenue Bulanan -> Sheet "Rekapan Bulanan" */
export function buildRevenueExportSheets(
  rows: MonthlyRevenueRow[],
  periodLabel = 'Semua Periode Tercatat',
): ExcelSheetSpec[] {
  const sorted = [...rows].sort((a, b) => a.periodMonth.localeCompare(b.periodMonth))
  let totalMoka = 0
  let totalTax = 0
  let totalGofood = 0
  let totalShopee = 0
  let totalNett = 0

  const dataRows: ExcelCellValue[][] = sorted.map((row, idx) => {
    totalMoka += row.omzetMoka
    totalTax += row.tax
    totalGofood += row.gofood
    totalShopee += row.shopeeFood
    totalNett += row.nettIncome
    return [
      idx + 1,
      row.periodMonth,
      formatMonthIndonesian(row.periodMonth),
      row.omzetMoka,
      row.tax,
      row.gofood,
      row.shopeeFood,
      row.nettIncome,
      row.notes ?? '',
    ]
  })

  return [
    {
      name: 'Rekapan Bulanan',
      title: 'Rekapan Bulanan — Pendapatan Rahardjo Coffee',
      period: `Periode: ${periodLabel}`,
      headers: [
        'No',
        'Bulan (YYYY-MM)',
        'Nama Bulan',
        'Omzet Moka',
        'Tax',
        'GoFood',
        'Shopee Food',
        'Nett Income',
        'Catatan',
      ],
      rows: dataRows,
      totalRow:
        dataRows.length > 0
          ? [
              '',
              'TOTAL',
              '',
              round2(totalMoka),
              round2(totalTax),
              round2(totalGofood),
              round2(totalShopee),
              round2(totalNett),
              '',
            ]
          : undefined,
      columnFormats: [
        'number',
        'text',
        'text',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'text',
      ],
    },
  ]
}

/** 2) Belanja Bulanan -> Sheet "Budget 2026" */
export function buildMonthlyPurchaseExportSheets(
  rows: MonthlyPurchaseRow[],
  yearMonth: string,
): ExcelSheetSpec[] {
  const monthLabel = formatMonthIndonesian(yearMonth)
  const totals = summarizeMonthlyPurchases(rows)
  let totalPlannedQty = 0
  let totalPriceSum = 0

  const dataRows: ExcelCellValue[][] = rows.map((row, idx) => {
    totalPlannedQty += row.plannedQty
    if (row.totalPrice !== null) totalPriceSum += row.totalPrice
    return [
      idx + 1,
      row.itemCode,
      row.itemName,
      row.unitSymbol,
      row.qtyProduct ?? '',
      row.plannedQty,
      row.unitPrice,
      row.totalPrice,
      row.budget,
      row.cost,
      row.actualQty,
      row.transactionDate ?? '',
      row.vendor ?? '',
      row.paidBy ?? '',
      row.notes ?? '',
    ]
  })

  return [
    {
      name: 'Budget 2026',
      title: 'Belanja Bulanan — Rencana vs Realisasi',
      period: `Periode: ${monthLabel} (${yearMonth})`,
      headers: [
        'No',
        'Kode Item',
        'Nama Item',
        'Satuan',
        'QTY Product',
        'Rencana Pembelian',
        'Harga Satuan',
        'Harga Total',
        'Budget',
        'Cost',
        'Realisasi Pembelian',
        'Tanggal Transaksi',
        'Vendor',
        'Paid by',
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
              round3(totalPlannedQty),
              '',
              round2(totalPriceSum),
              totals.totalBudget,
              totals.totalCost,
              totals.totalActualQty,
              '',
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
        'currency',
        'currency',
        'currency',
        'currency',
        'number',
        'date',
        'text',
        'text',
        'text',
      ],
    },
  ]
}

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

/** 5) HPP dan Laba Rugi -> Sheets "Laba Rugi" + "Rincian HPP Item" */
export function buildPnlExportSheets(
  pnl: PnlView,
  yearMonth: string,
  expenseLines: ExpenseLine[] = [],
): ExcelSheetSpec[] {
  const monthLabel = formatMonthIndonesian(yearMonth)
  const actual = buildPnlStatement(pnl, 'actual')
  const scenario = buildPnlStatement(pnl, 'scenario')
  const expenseTotal =
    expenseLines.length > 0
      ? round2(expenseLines.reduce((sum, l) => sum + l.total, 0))
      : pnl.otherExpenses

  const actualNet = netProfit(actual.afterIncentiveAndTax, expenseTotal)
  const scenarioNet = netProfit(scenario.afterIncentiveAndTax, expenseTotal)

  const rows: ExcelCellValue[][] = [
    [
      'Pendapatan Kotor (Nett Income)',
      actual.revenue,
      scenario.revenue,
      'Nett Income dari menu Pendapatan Bulanan',
    ],
    [
      'HPP (Harga Pokok Penjualan)',
      actual.hpp ?? 'Belum dihitung',
      scenario.hpp ?? 'Belum dihitung',
      `Aktual: Weighted Average (status ${pnl.hppStatus}) · Skenario: 40% Pendapatan`,
    ],
    [
      'Laba Kotor',
      actual.grossProfit ?? 'Belum dihitung',
      scenario.grossProfit ?? 'Belum dihitung',
      'Pendapatan Kotor dikurangi HPP',
    ],
  ]

  if (expenseLines.length > 0) {
    for (const line of expenseLines) {
      rows.push([
        `  Pengeluaran: ${line.label}`,
        line.total,
        line.total,
        'Pengeluaran tidak langsung',
      ])
    }
  }

  rows.push(
    [
      'Total Pengeluaran Tidak Langsung',
      expenseTotal,
      expenseTotal,
      'Total biaya operasional bulan ini',
    ],
    [
      `Insentif (${formatRateLabel(pnl.incentiveRate, '5%')})`,
      actual.incentive ?? 'Belum dihitung',
      scenario.incentive ?? 'Belum dihitung',
      'Dihitung dari Laba Kotor',
    ],
    [
      `Pajak (${formatRateLabel(pnl.taxRate, '10%')})`,
      actual.tax ?? 'Belum dihitung',
      scenario.tax ?? 'Belum dihitung',
      'Dihitung dari Laba Kotor',
    ],
    [
      'Laba Setelah Insentif & Pajak',
      actual.afterIncentiveAndTax ?? 'Belum dihitung',
      scenario.afterIncentiveAndTax ?? 'Belum dihitung',
      'Laba Kotor dikurangi Insentif dan Pajak',
    ],
  )

  const sheets: ExcelSheetSpec[] = [
    {
      name: 'Laba Rugi',
      title: 'Laporan HPP & Laba Rugi — Rahardjo Coffee',
      period: `Periode: ${monthLabel} (${yearMonth})`,
      headers: [
        'Komponen Laporan',
        'HPP Aktual (Rp)',
        'Skenario HPP 40% (Rp)',
        'Keterangan',
      ],
      rows,
      totalRow: [
        'Laba Bersih',
        actualNet ?? 'Belum dihitung',
        scenarioNet ?? 'Belum dihitung',
        'Laba Kotor − Pengeluaran Tidak Langsung − Insentif − Pajak',
      ],
      columnFormats: ['text', 'currency', 'currency', 'text'],
    },
  ]

  if (pnl.items.length > 0) {
    let totalQty = 0
    let totalHpp = 0
    let hasAllHpp = true
    const itemRows: ExcelCellValue[][] = pnl.items.map((item, idx) => {
      totalQty = round3(totalQty + item.consumedBaseQty)
      if (item.actualHpp !== null) {
        totalHpp = round2(totalHpp + item.actualHpp)
      } else {
        hasAllHpp = false
      }
      return [
        idx + 1,
        item.itemName,
        item.consumedBaseQty,
        item.weightedAverageCost ?? 'Belum ada biaya',
        item.actualHpp ?? 'Belum dihitung',
      ]
    })

    sheets.push({
      name: 'Rincian HPP Item',
      title: 'Rincian HPP Aktual per Bahan (Weighted Average)',
      period: `Periode: ${monthLabel} (${yearMonth})`,
      headers: ['No', 'Nama Bahan', 'Total Pemakaian', 'Biaya Rata-rata (Rp)', 'HPP Aktual (Rp)'],
      rows: itemRows,
      totalRow: ['', 'TOTAL', totalQty, '', hasAllHpp ? totalHpp : 'Belum lengkap'],
      columnFormats: ['number', 'text', 'number', 'currency', 'currency'],
    })
  }

  return sheets
}
