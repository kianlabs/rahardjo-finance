import type { DailyItemRow, DailyReportAggregate } from '../daily/aggregate'
import type { DailyRevenueSummary } from '../daily/revenue'
import type { MonthClose } from '../finance/api'
import type { PnlView } from '../finance/calc'
import type { MonthlyItemUsage } from '../monthly/types'
import { downloadBlob } from './download'
import {
  buildDailyTables,
  buildFinanceTables,
  buildMonthlyTable,
  type ExportTable,
} from './tables'

// Characters that make a spreadsheet treat a text cell as a formula (including leading whitespace).
const FORMULA_TRIGGER = /^(?:\s*[=+\-@]|[\t\r\n])/

/**
 * Escapes a single CSV field according to RFC 4180:
 * - If the field contains quotes, commas, CR (\r), or LF (\n), it is enclosed in double quotes.
 * - Any double quote (") inside the field is escaped by preceding it with another double quote ("").
 * - null and undefined are converted to empty strings ("").
 *
 * Formula injection: text values starting with = + - @ tab or CR get a leading
 * single quote so spreadsheets show them as text. Real numbers (type number)
 * are left untouched, and a lone "-" placeholder is harmless so it stays as is.
 */
export function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  let str = String(value)
  if (typeof value === 'string' && str !== '-' && FORMULA_TRIGGER.test(str)) {
    str = `'${str}`
  }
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
 * Renders neutral tables as one CSV document. The first table is written
 * as-is; every following table is preceded by a blank line and its name.
 */
export function tablesToCsv(tables: ExportTable[]): string {
  return tables
    .map((table, index) => {
      const csv = generateCsv(table.headers, table.rows)
      return index === 0 ? csv : `\r\n\r\n${escapeCsvField(table.name)}\r\n${csv}`
    })
    .join('')
}

/**
 * Initiates a browser download of the CSV content with UTF-8 BOM (\uFEFF)
 * for proper encoding in spreadsheet software like Microsoft Excel.
 * Safely no-ops in non-browser/SSR environments.
 */
export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  downloadBlob(filename, blob)
}

export interface ExportDailyReportOptions {
  date?: string
  filename?: string
  download?: boolean
  /** Revenue is exported only when `showRevenue` is true and `revenue` is provided. */
  showRevenue?: boolean
  revenue?: DailyRevenueSummary | null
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

  const csv = tablesToCsv(
    buildDailyTables(items, { showRevenue: options?.showRevenue, revenue: options?.revenue }),
  )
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

  const csv = tablesToCsv([buildMonthlyTable(items)])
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

  const csv = tablesToCsv(buildFinanceTables(pnl, options.monthLabel))
  if (options.download) {
    const filename =
      options.filename ||
      `laporan-keuangan${options.yearMonth ? `-${options.yearMonth}` : ''}.csv`
    downloadCsv(filename, csv)
  }
  return csv
}
