import { describe, expect, it } from 'vitest'
import { buildMonthlyDailyMatrixTable } from '../export/tables'
import {
  aggregateMonthlyDailyMatrix,
  buildMonthlySoldByItemMap,
  getDaysInYearMonth,
} from './dailyMatrix'
import type { ItemBaseInfo, ShiftReportLineInfo } from './types'

const items: ItemBaseInfo[] = [
  {
    id: 'item-espresso',
    code: 'ESP01',
    name: 'Beans Espresso',
    categoryId: 'cat-1',
    categoryName: 'Biji Kopi',
    baseUnitId: 'u-gr',
    unitSymbol: 'gr',
    monthlyUsageLimit: 10000,
    monthlyWarningThreshold: 8000,
    isActive: true,
  },
  {
    id: 'item-milk',
    code: 'MLK01',
    name: 'Fresh Milk',
    categoryId: 'cat-2',
    categoryName: 'Dairy',
    baseUnitId: 'u-ml',
    unitSymbol: 'ml',
    monthlyUsageLimit: null,
    monthlyWarningThreshold: null,
    isActive: true,
  },
]

describe('dailyMatrix (Rekap bulanan 1..akhir bulan Fase 4)', () => {
  it('menghitung jumlah hari tiap bulan dengan akurat termasuk tahun kabisat', () => {
    expect(getDaysInYearMonth('2026-11')).toBe(30)
    expect(getDaysInYearMonth('2026-12')).toBe(31)
    expect(getDaysInYearMonth('2026-02')).toBe(28)
    expect(getDaysInYearMonth('2028-02')).toBe(29)
  })

  it('menjumlahkan SEMUA hari termasuk hari 1 dan 2 (memperbaiki anomali Sheets 8543 -> 9209)', () => {
    const lines: ShiftReportLineInfo[] = [
      // Hari 1: Shift 1 (200) + Shift 2 (66) = 266
      { shiftReportId: 'r-1a', reportDate: '2026-11-01', itemId: 'item-espresso', soldQty: 200, calibrationQty: 10, wasteQty: 0 },
      { shiftReportId: 'r-1b', reportDate: '2026-11-01', itemId: 'item-espresso', soldQty: 66, calibrationQty: 0, wasteQty: 5 },
      // Hari 2: 400
      { shiftReportId: 'r-2a', reportDate: '2026-11-02', itemId: 'item-espresso', soldQty: 400, calibrationQty: 0, wasteQty: 0 },
      // Hari 3-30: 8543 (contoh: hari 3 = 3000, hari 30 = 5543)
      { shiftReportId: 'r-3a', reportDate: '2026-11-03', itemId: 'item-espresso', soldQty: 3000, calibrationQty: 20, wasteQty: 0 },
      { shiftReportId: 'r-30a', reportDate: '2026-11-30', itemId: 'item-espresso', soldQty: 5543, calibrationQty: 0, wasteQty: 15 },
    ]

    const matrix = aggregateMonthlyDailyMatrix(items, lines, '2026-11')
    expect(matrix.daysInMonth).toBe(30)

    const espresso = matrix.rows.find((r) => r.itemId === 'item-espresso')!
    expect(espresso.dailySold).toHaveLength(30)
    expect(espresso.dailySold[0]).toBe(266) // tanggal 1
    expect(espresso.dailySold[1]).toBe(400) // tanggal 2
    expect(espresso.dailySold[2]).toBe(3000) // tanggal 3
    expect(espresso.dailySold[29]).toBe(5543) // tanggal 30
    expect(espresso.totalSold).toBe(9209) // 266 + 400 + 8543 (bukan 8543!)
    expect(espresso.calibrationQty).toBe(30)
    expect(espresso.wasteQty).toBe(20)
    // Total pemakaian untuk Fase 5 HPP = Sold + Kalibrasi + Rusak/Kedaluwarsa
    expect(espresso.totalConsumption).toBe(9259)

    const milk = matrix.rows.find((r) => r.itemId === 'item-milk')!
    expect(milk.totalSold).toBe(0)
    expect(milk.totalConsumption).toBe(0)
  })

  it('membangun map Sold bulanan per item untuk Barang Keluar Gudang tanpa memotong dua kali', () => {
    const lines: ShiftReportLineInfo[] = [
      { shiftReportId: 'r-1', reportDate: '2026-11-01', itemId: 'item-espresso', soldQty: 266, calibrationQty: 10, wasteQty: 5 },
      { shiftReportId: 'r-2', reportDate: '2026-11-02', itemId: 'item-espresso', soldQty: 400, calibrationQty: 0, wasteQty: 0 },
    ]
    const soldMap = buildMonthlySoldByItemMap(lines)
    expect(soldMap.get('item-espresso')).toBe(666)
    expect(soldMap.has('item-milk')).toBe(false)
  })

  it('menghasilkan tabel ekspor Rekap harian tanpa kolom uang', () => {
    const matrix = aggregateMonthlyDailyMatrix(
      [items[0]],
      [{ shiftReportId: 'r-1', reportDate: '2026-11-01', itemId: 'item-espresso', soldQty: 266, calibrationQty: 10, wasteQty: 4 }],
      '2026-11',
    )
    const table = buildMonthlyDailyMatrixTable(matrix)
    expect(table.headers).toContain('1')
    expect(table.headers).toContain('30')
    expect(table.headers).toContain('TOTAL Terjual')
    expect(table.headers).toContain('Total Pemakaian')
    expect(table.headers.join(' ')).not.toMatch(/Rp|Harga|Omzet/)
    expect(table.rows[0][4]).toBe(266) // day 1
    expect(table.rows[0][34]).toBe(266) // TOTAL Terjual
    expect(table.rows[0][37]).toBe(280) // Total Pemakaian (266 + 10 + 4)
  })
})
