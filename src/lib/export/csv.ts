import type { DailyItemRow, DailyReportAggregate } from '../daily/aggregate'
import type { MonthClose } from '../finance/api'
import type { PnlView } from '../finance/calc'
import type { MonthlyItemUsage } from '../monthly/types'

/**
 * Escapes a single CSV field according to RFC 4180:
 * - If the field contains quotes, commas, CR (\r), or LF (\n), it is enclosed in double quotes.
 * - Any double quote (") inside the field is escaped by preceding it with another double quote ("").
 * - null and undefined are converted to empty strings ("").
 */
export function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Generic CSV generator adhering to RFC 4180.
 * Records are delimited by CRLF (\r\n).
 */
export function generateCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const lines: string[] = []
  if (headers.length > 0) {
    lines.push(headers.map(escapeCsvField).join(','))
  }
  for (const row of rows) {
    lines.push(row.map(escapeCsvField).join(','))
  }
  return lines.join('\r\n')
}

/**
 * Initiates a browser download of the CSV content with UTF-8 BOM (\uFEFF)
 * for proper encoding in spreadsheet software like Microsoft Excel.
 * Safely no-ops in non-browser/SSR environments.
 */
export function downloadCsv(filename: string, csvContent: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export interface ExportDailyReportOptions {
  date?: string
  filename?: string
  download?: boolean
}

/**
 * Formats daily inventory reconciliation data into an RFC 4180 CSV string.
 * Supports passing either a DailyReportAggregate or an array of DailyItemRow.
 */
export function exportDailyReportCsv(
  reportOrItems: DailyReportAggregate | DailyItemRow[],
  options?: ExportDailyReportOptions
): string {
  const items = Array.isArray(reportOrItems) ? reportOrItems : reportOrItems.items
  const date = options?.date ?? (!Array.isArray(reportOrItems) ? reportOrItems.date : undefined)

  const headers = [
    'No',
    'Kode Bahan',
    'Nama Bahan Baku',
    'Satuan',
    'Stok Awal',
    'Masuk 1',
    'Masuk 2',
    'Terjual',
    'Kalibrasi',
    'Rusak',
    'Stok Akhir',
    'Alasan Rusak',
    'Status Validasi',
  ]

  const rows: (string | number)[][] = items.map((item, index) => {
    const reasons =
      item.wasteReasons && item.wasteReasons.length > 0 ? item.wasteReasons.join('; ') : '-'
    const validation = item.hasMismatch ? item.mismatchMessage || 'Mismatch' : 'Valid'
    return [
      index + 1,
      item.itemCode,
      item.itemName,
      item.unitSymbol,
      item.openingQty,
      item.incoming1Qty,
      item.incoming2Qty,
      item.soldQty,
      item.calibrationQty,
      item.wasteQty,
      item.closingQty,
      reasons,
      validation,
    ]
  })

  const csv = generateCsv(headers, rows)
  if (options?.download) {
    const filename = options.filename || `laporan-harian${date ? `-${date}` : ''}.csv`
    downloadCsv(filename, csv)
  }
  return csv
}

export interface ExportMonthlyUsageOptions {
  yearMonth?: string
  filename?: string
  download?: boolean
}

/**
 * Formats monthly raw material usage recap into an RFC 4180 CSV string.
 * Supports passing either an array of MonthlyItemUsage or an object with items.
 */
export function exportMonthlyUsageCsv(
  itemsOrData: MonthlyItemUsage[] | { items: MonthlyItemUsage[]; yearMonth?: string },
  options?: ExportMonthlyUsageOptions
): string {
  const items = Array.isArray(itemsOrData) ? itemsOrData : itemsOrData.items
  const yearMonth =
    options?.yearMonth ?? (!Array.isArray(itemsOrData) ? itemsOrData.yearMonth : undefined)

  const headers = [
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
    'Ambang Peringatan',
    'Persentase Batas (%)',
    'Status',
  ]

  const rows: (string | number)[][] = items.map((item, index) => {
    const pct = item.percentageOfLimit !== null ? `${item.percentageOfLimit.toFixed(1)}%` : '-'
    return [
      index + 1,
      item.itemCode,
      item.itemName,
      item.categoryName || '-',
      item.unitSymbol,
      item.soldQty,
      item.calibrationQty,
      item.wasteQty,
      item.totalUsage,
      item.monthlyUsageLimit ?? '-',
      item.monthlyWarningThreshold ?? '-',
      pct,
      item.status,
    ]
  })

  const csv = generateCsv(headers, rows)
  if (options?.download) {
    const filename = options.filename || `rekap-bulanan${yearMonth ? `-${yearMonth}` : ''}.csv`
    downloadCsv(filename, csv)
  }
  return csv
}

export interface ExportFinanceSummaryOptions {
  monthLabel?: string
  yearMonth?: string
  filename?: string
  download?: boolean
}

/**
 * Formats financial summary (P&L metrics and itemized HPP calculation) into an RFC 4180 CSV string.
 * Supports passing either a PnlView or MonthClose object.
 */
export function exportFinanceSummaryCsv(
  pnlOrMonthClose: PnlView | MonthClose,
  optionsOrLabel?: string | ExportFinanceSummaryOptions
): string {
  const pnl = 'pnl' in pnlOrMonthClose ? pnlOrMonthClose.pnl : pnlOrMonthClose
  const options: ExportFinanceSummaryOptions =
    typeof optionsOrLabel === 'string'
      ? { monthLabel: optionsOrLabel }
      : optionsOrLabel ?? {}

  const summaryHeaders = ['Komponen Laporan', 'Nilai', 'Keterangan']
  const summaryRows: (string | number)[][] = []

  if (options.monthLabel) {
    summaryRows.push(['Periode', options.monthLabel, 'Bulan laporan'])
  }

  summaryRows.push(
    ['Omzet Shift Tercatat', pnl.recordedRevenue, 'Total omzet shift tercatat'],
    ['Perbandingan 40% Omzet', pnl.comparison40, '40% dari omzet shift tercatat'],
    ['HPP Aktual', pnl.actualHpp ?? 'Belum dihitung', `Status HPP: ${pnl.hppStatus}`],
    ['Pengeluaran Lain', pnl.otherExpenses, 'Total pengeluaran operasional'],
    ['Laba Kotor', pnl.grossProfit ?? 'Belum dihitung', 'Omzet shift dikurangi HPP aktual'],
    [
      'Tarif Insentif',
      pnl.incentiveRate !== null ? `${(pnl.incentiveRate * 100).toFixed(1)}%` : 'Belum diatur',
      'Persentase insentif dari laba kotor',
    ],
    ['Insentif', pnl.incentive ?? 'Belum dihitung', 'Nominal insentif'],
    [
      'Tarif Pajak',
      pnl.taxRate !== null ? `${(pnl.taxRate * 100).toFixed(1)}%` : 'Belum diatur',
      'Persentase pajak dari laba kotor',
    ],
    ['Pajak', pnl.tax ?? 'Belum dihitung', 'Nominal pajak'],
    [
      'Laba Setelah Insentif dan Pajak',
      pnl.profitAfterIncentiveAndTax ?? 'Belum dihitung',
      'Laba kotor dikurangi insentif dan pajak',
    ],
  )

  const summaryCsv = generateCsv(summaryHeaders, summaryRows)

  let fullCsv = summaryCsv
  if (pnl.items && pnl.items.length > 0) {
    const itemHeaders = ['No', 'Nama Item', 'Konsumsi', 'Biaya Rata-rata (Rp)', 'HPP Aktual (Rp)']
    const itemRows: (string | number)[][] = pnl.items.map((item, index) => [
      index + 1,
      item.itemName,
      item.consumedBaseQty,
      item.weightedAverageCost ?? 'Belum ada biaya',
      item.actualHpp ?? 'Belum dihitung',
    ])
    const itemCsv = generateCsv(itemHeaders, itemRows)
    fullCsv = `${summaryCsv}\r\n\r\nRincian HPP Item\r\n${itemCsv}`
  }

  if (options.download) {
    const filename =
      options.filename ||
      `laporan-keuangan${options.yearMonth ? `-${options.yearMonth}` : ''}.csv`
    downloadCsv(filename, fullCsv)
  }

  return fullCsv
}
