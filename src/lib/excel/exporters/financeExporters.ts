import { netProfit, type PnlView } from '@/lib/finance/calc'
import {
  calculateOverallFinancialRecapTotal,
  type DailyFinancialRecapRow,
  type MonthlyFinancialRecapSummary,
} from '@/lib/finance/financialRecapModel'
import {
  summarizeMonthlyPurchases,
  type MonthlyPurchaseRow,
} from '@/lib/finance/monthlyPurchaseModel'
import { buildPnlStatement, type ExpenseLine } from '@/lib/finance/pnlStatement'
import type { MonthlyRevenueRow } from '@/lib/finance/revenueModel'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'

import type { ExcelCellValue, ExcelSheetSpec } from '../workbook'
import { round2, round3 } from './shared'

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

/** 2) Belanja Bulanan -> Sheet "Budget <tahun>" */
export function buildMonthlyPurchaseExportSheets(
  rows: MonthlyPurchaseRow[],
  yearMonth: string,
): ExcelSheetSpec[] {
  const monthLabel = formatMonthIndonesian(yearMonth)
  const year = yearMonth.slice(0, 4)
  const sheetName = /^\d{4}$/.test(year) ? `Budget ${year}` : 'Budget'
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
      name: sheetName,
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
      'Insentif',
      actual.incentive,
      scenario.incentive,
      'Nominal insentif manual bulan ini',
    ],
    [
      'Pajak',
      actual.tax,
      scenario.tax,
      'Total pajak dari input Rekapan Keuangan',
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

/** 4) Rekapan Keuangan -> 2 Sheet: "Rekap Bulanan" & "Input Harian" */
export function buildFinancialRecapExportSheets(
  dailyRows: DailyFinancialRecapRow[],
  monthlySummaries: MonthlyFinancialRecapSummary[],
  periodLabel = 'Semua Periode Tercatat',
): ExcelSheetSpec[] {
  const overall = calculateOverallFinancialRecapTotal(monthlySummaries)
  const sortedMonthly = [...monthlySummaries].sort((a, b) =>
    a.periodMonth.localeCompare(b.periodMonth),
  )
  const sortedDaily = [...dailyRows].sort((a, b) => a.entryDate.localeCompare(b.entryDate))

  const monthlySheetRows: ExcelCellValue[][] = sortedMonthly.map((row, idx) => [
    idx + 1,
    formatMonthIndonesian(row.periodMonth),
    row.dayCount,
    round2(row.omzetMoka),
    round2(row.tax),
    round2(row.gofood),
    round2(row.shopeeFood),
    round2(row.nettIncome),
    round2(row.expenseOperasional),
    round2(row.expenseListrikAir),
    round2(row.expenseWifi),
    round2(row.expensePajak),
    round2(row.expenseIuran),
    round2(row.expenseGaji),
    round2(row.expenseSewa),
    round2(row.totalPengeluaran),
    round2(row.saldoCash),
    round2(row.laba),
    round2(row.cashBalancing),
    round2(row.selisihCashBalancing),
    row.presentaseProfit === null ? '' : row.presentaseProfit,
  ])

  const dailySheetRows: ExcelCellValue[][] = sortedDaily.map((row) => [
    row.entryDate,
    round2(row.omzetMoka),
    round2(row.tax),
    round2(row.gofood),
    round2(row.shopeeFood),
    round2(row.nettIncome),
    round2(row.expenseOperasional),
    round2(row.expenseListrikAir),
    round2(row.expenseWifi),
    round2(row.expensePajak),
    round2(row.expenseIuran),
    round2(row.expenseGaji),
    round2(row.expenseSewa),
    round2(row.totalPengeluaran),
    round2(row.saldoCash),
    round2(row.laba),
    round2(row.cashBalancing),
    round2(row.selisihCashBalancing),
    row.presentaseProfit === null ? '' : row.presentaseProfit,
    row.notes ?? '',
  ])

  return [
    {
      name: 'Rekap Bulanan',
      title: 'Rekap Bulanan Otomatis — Rekapan Keuangan',
      period: `Periode: ${periodLabel}`,
      headers: [
        'No',
        'Bulan',
        'Hari',
        'Omzet Moka',
        'Tax',
        'GoFood',
        'Shopee Food',
        'Nett Income',
        'Operasional',
        'Listrik/Air',
        'My Republik',
        'Pajak',
        'Iuran',
        'Gaji',
        'Sewa Tempat',
        'Total Pengeluaran',
        'Saldo Uang Cash',
        'Surplus Kas',
        'Cash Balancing',
        'Selisih Cash',
        'Presentase Profit',
      ],
      rows: monthlySheetRows,
      totalRow: [
        '',
        'TOTAL',
        overall.dayCount,
        round2(overall.omzetMoka),
        round2(overall.tax),
        round2(overall.gofood),
        round2(overall.shopeeFood),
        round2(overall.nettIncome),
        round2(overall.expenseOperasional),
        round2(overall.expenseListrikAir),
        round2(overall.expenseWifi),
        round2(overall.expensePajak),
        round2(overall.expenseIuran),
        round2(overall.expenseGaji),
        round2(overall.expenseSewa),
        round2(overall.totalPengeluaran),
        round2(overall.saldoCash),
        round2(overall.laba),
        round2(overall.cashBalancing),
        round2(overall.selisihCashBalancing),
        overall.presentaseProfit === null ? '' : overall.presentaseProfit,
      ],
      columnFormats: [
        'number',
        'text',
        'number',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'percent',
      ],
    },
    {
      name: 'Input Harian',
      title: 'Input Harian — Rekapan Keuangan Rahardjo Coffee',
      period: `Periode: ${periodLabel}`,
      headers: [
        'Tanggal',
        'Omzet Moka',
        'Tax',
        'GoFood',
        'Shopee Food',
        'Nett Income',
        'Operasional',
        'Listrik/Air',
        'My Republik',
        'Pajak',
        'Iuran',
        'Gaji',
        'Sewa Tempat',
        'Total Pengeluaran',
        'Saldo Uang Cash',
        'Surplus Kas',
        'Cash Balancing',
        'Selisih Cash',
        'Presentase Profit',
        'Catatan',
      ],
      rows: dailySheetRows,
      totalRow: [
        'TOTAL',
        round2(overall.omzetMoka),
        round2(overall.tax),
        round2(overall.gofood),
        round2(overall.shopeeFood),
        round2(overall.nettIncome),
        round2(overall.expenseOperasional),
        round2(overall.expenseListrikAir),
        round2(overall.expenseWifi),
        round2(overall.expensePajak),
        round2(overall.expenseIuran),
        round2(overall.expenseGaji),
        round2(overall.expenseSewa),
        round2(overall.totalPengeluaran),
        round2(overall.saldoCash),
        round2(overall.laba),
        round2(overall.cashBalancing),
        round2(overall.selisihCashBalancing),
        overall.presentaseProfit === null ? '' : overall.presentaseProfit,
        '',
      ],
      columnFormats: [
        'date',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'percent',
        'text',
      ],
    },
  ]
}
