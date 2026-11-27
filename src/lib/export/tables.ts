import type { DailyItemRow } from '../daily/aggregate'
import type { DailyRevenueSummary } from '../daily/revenue'
import { pnlNetProfit, type PnlView } from '../finance/calc'
import type { MonthlyDailyMatrix, MonthlyItemUsage } from '../monthly/types'

export type ExportCell = string | number | null | undefined

/** Format-neutral table shared by the CSV and XLSX exporters. */
export interface ExportTable {
  name: string
  headers: string[]
  rows: ExportCell[][]
}

export interface DailyTableOptions {
  /** Revenue (omzet) is only included when this is true AND `revenue` is given. */
  showRevenue?: boolean
  revenue?: DailyRevenueSummary | null
}

export function buildDailyTable(items: DailyItemRow[]): ExportTable {
  return {
    name: 'Rekap harian',
    headers: [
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
    ],
    rows: items.map((item, index) => {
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
    }),
  }
}

export function buildDailyRevenueTable(revenue: DailyRevenueSummary): ExportTable {
  const rows: ExportCell[][] = revenue.shifts.map((shift) => [
    shift.shiftName,
    shift.status,
    shift.amount,
  ])
  rows.push(['Total shift final', '', revenue.totalFinal])
  return { name: 'Omzet', headers: ['Shift', 'Status', 'Omzet (Rp)'], rows }
}

export function buildDailyTables(items: DailyItemRow[], options: DailyTableOptions = {}): ExportTable[] {
  const tables = [buildDailyTable(items)]
  if (options.showRevenue === true && options.revenue) {
    tables.push(buildDailyRevenueTable(options.revenue))
  }
  return tables
}

export function buildMonthlyDailyMatrixTable(matrix: MonthlyDailyMatrix): ExportTable {
  const dayHeaders = Array.from({ length: matrix.daysInMonth }, (_, idx) => String(idx + 1))
  return {
    name: 'Rekap harian',
    headers: [
      'No',
      'Kode Bahan',
      'Nama Bahan Baku',
      'Satuan',
      ...dayHeaders,
      'TOTAL Terjual',
      'Kalibrasi',
      'Rusak',
      'Total Pemakaian',
    ],
    rows: matrix.rows.map((row, index) => [
      index + 1,
      row.itemCode,
      row.itemName,
      row.unitSymbol,
      ...row.dailySold,
      row.totalSold,
      row.calibrationQty,
      row.wasteQty,
      row.totalConsumption,
    ]),
  }
}

export function buildMonthlyTable(items: MonthlyItemUsage[]): ExportTable {
  return {
    name: 'Rekap bulanan',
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
      'Ambang Peringatan',
      'Persentase Batas (%)',
      'Status',
    ],
    rows: items.map((item, index) => [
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
      item.percentageOfLimit !== null ? `${item.percentageOfLimit.toFixed(1)}%` : '-',
      item.status,
    ]),
  }
}

function ratePercent(rate: number | null): string {
  return rate !== null ? `${(rate * 100).toFixed(1)}%` : 'Belum diatur'
}

export function buildFinanceSummaryTable(pnl: PnlView, monthLabel?: string): ExportTable {
  const rows: ExportCell[][] = []
  if (monthLabel) rows.push(['Periode', monthLabel, 'Bulan laporan'])
  rows.push(
    ['Pendapatan Kotor', pnl.recordedRevenue, 'Nett Income dari menu Pendapatan bulanan'],
    ['Perbandingan 40% Pendapatan', pnl.comparison40, '40% dari pendapatan kotor (pembanding, bukan HPP aktual)'],
    ['HPP Aktual', pnl.actualHpp ?? 'Belum dihitung', `Status HPP: ${pnl.hppStatus}`],
    ['Pengeluaran Tidak Langsung', pnl.otherExpenses, 'Total pengeluaran operasional tidak langsung'],
    ['Laba Kotor', pnl.grossProfit ?? 'Belum dihitung', 'Pendapatan kotor dikurangi HPP aktual'],
    ['Tarif Insentif', ratePercent(pnl.incentiveRate), 'Persentase insentif dari laba kotor'],
    ['Insentif', pnl.incentive ?? 'Belum dihitung', 'Nominal insentif'],
    ['Tarif Pajak', ratePercent(pnl.taxRate), 'Persentase pajak dari laba kotor'],
    ['Pajak', pnl.tax ?? 'Belum dihitung', 'Nominal pajak'],
    [
      'Laba Setelah Insentif dan Pajak',
      pnl.profitAfterIncentiveAndTax ?? 'Belum dihitung',
      'Laba kotor dikurangi insentif dan pajak',
    ],
    [
      'Laba bersih',
      pnlNetProfit(pnl) ?? 'Belum dihitung',
      'Laba kotor dikurangi biaya operasional, insentif, dan pajak',
    ],
  )
  return { name: 'Ringkasan', headers: ['Komponen Laporan', 'Nilai', 'Keterangan'], rows }
}

export function buildFinanceItemsTable(pnl: PnlView): ExportTable {
  return {
    name: 'Rincian HPP Item',
    headers: ['No', 'Nama Item', 'Konsumsi', 'Biaya Rata-rata (Rp)', 'HPP Aktual (Rp)'],
    rows: pnl.items.map((item, index) => [
      index + 1,
      item.itemName,
      item.consumedBaseQty,
      item.weightedAverageCost ?? 'Belum ada biaya',
      item.actualHpp ?? 'Belum dihitung',
    ]),
  }
}

export function buildFinanceTables(pnl: PnlView, monthLabel?: string): ExportTable[] {
  const tables = [buildFinanceSummaryTable(pnl, monthLabel)]
  if (pnl.items && pnl.items.length > 0) tables.push(buildFinanceItemsTable(pnl))
  return tables
}
