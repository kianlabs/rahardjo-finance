import { describe, expect, it } from 'vitest'

import { buildPnlView } from '../finance/calc'
import type { ExpenseCategoryRow } from '../finance/api'
import type { MonthlyPurchaseItemOption, MonthlyPurchaseRow } from '../finance/monthlyPurchaseModel'
import type { MonthlyRevenueRow } from '../finance/revenueModel'
import type { MonthlyDailyMatrix } from '../monthly/types'
import type { ActiveItemWithUnit, ShiftRow } from '../shift/calc'
import type { WarehouseStockRow } from '../warehouse/warehouseStockModel'
import {
  buildDailyMonthlyExportSheets,
  buildMonthlyPurchaseExportSheets,
  buildPnlExportSheets,
  buildRevenueExportSheets,
  buildWarehouseStockExportSheets,
} from './exporters'
import {
  parseDailyShiftImport,
  parseMonthlyPurchaseImport,
  parsePnlExpenseImport,
  parseRevenueImport,
  parseWarehouseStockImport,
} from './parsers'
import {
  buildDailyShiftTemplateSheets,
  buildMonthlyPurchaseTemplateSheets,
  buildPnlExpenseTemplateSheets,
  buildRevenueTemplateSheets,
  buildWarehouseStockTemplateSheets,
} from './templates'
import {
  buildWriteSheets,
  readWorkbookFromBuffer,
  sheetToRawRows,
  workbookToArrayBuffer,
  type ExcelCellValue,
  type ExcelSheetSpec,
  type ExcelWorkbook,
} from './workbook'

const ITEMS: MonthlyPurchaseItemOption[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'ESP01',
    name: 'Espresso Blend',
    unitSymbol: 'gr',
    unitName: 'Gram',
    categoryName: 'Biji Kopi',
    isActive: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    code: 'MLK01',
    name: 'Fresh Milk',
    unitSymbol: 'ml',
    unitName: 'Mililiter',
    categoryName: 'Dairy',
    isActive: true,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    code: 'ICE01',
    name: 'Es Batu Kristal',
    unitSymbol: 'kg',
    unitName: 'Kilogram',
    categoryName: 'Es Batu',
    isActive: true,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    code: 'FRT01',
    name: 'Jeruk Nipis',
    unitSymbol: 'kg',
    unitName: 'Kilogram',
    categoryName: 'Buah',
    isActive: true,
  },
]

const ACTIVE_ITEMS: ActiveItemWithUnit[] = ITEMS.slice(0, 2).map((i) => ({
  id: i.id,
  code: i.code,
  name: i.name,
  base_unit_id: 'unit-1',
  unit_symbol: i.unitSymbol,
}))

const SHIFTS: ShiftRow[] = [
  { id: 'shift-1', code: 'SHIFT_1', name: 'Shift 1 (Pagi)', start_time: '07:00', end_time: '15:00' },
  { id: 'shift-2', code: 'SHIFT_2', name: 'Shift 2 (Sore)', start_time: '15:00', end_time: '23:00' },
]

const EXPENSE_CATEGORIES: ExpenseCategoryRow[] = [
  { id: 'cat-1', name: 'Listrik & Air', isActive: true },
  { id: 'cat-2', name: 'Gaji Staf', isActive: true },
  { id: 'cat-3', name: 'Nonaktif', isActive: false },
]

async function roundTripSpecs(specs: ExcelSheetSpec[]): Promise<ExcelWorkbook> {
  const buf = await workbookToArrayBuffer(specs)
  return readWorkbookFromBuffer(buf)
}

async function makeWorkbook(sheetName: string, aoa: ExcelCellValue[][]): Promise<ExcelWorkbook> {
  const [headers, ...rows] = aoa
  const spec: ExcelSheetSpec = {
    name: sheetName,
    headers: (headers ?? []).map((h) => String(h ?? '')),
    rows,
  }
  return roundTripSpecs([spec])
}

describe('Excel Exporters (write-excel-file + read-excel-file)', () => {
  it('exports Revenue Bulanan with title, period, Rupiah format, and TOTAL row', async () => {
    const rows: MonthlyRevenueRow[] = [
      {
        id: 'rev-1',
        periodMonth: '2026-10',
        omzetMoka: 20000000,
        tax: 2000000,
        gofood: 3000000,
        shopeeFood: 1000000,
        nettIncome: 26000000,
        notes: 'Oktober lancar',
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'rev-2',
        periodMonth: '2026-11',
        omzetMoka: 25000000,
        tax: 2500000,
        gofood: 3500000,
        shopeeFood: 1500000,
        nettIncome: 32500000,
        notes: null,
        createdAt: '2026-11-28T00:00:00Z',
        updatedAt: '2026-11-28T00:00:00Z',
      },
    ]

    const specs = buildRevenueExportSheets(rows)
    const writeSheets = buildWriteSheets(specs)
    // Verify Rupiah number format applied to Omzet Moka cell (row index 4 -> col index 3)
    const omzetCell = writeSheets[0].data[4]?.[3]
    expect(omzetCell && typeof omzetCell === 'object' && 'format' in omzetCell ? omzetCell.format : '').toContain('Rp')
    expect(writeSheets[0].columns?.length).toBe(9)

    const wb = await roundTripSpecs(specs)
    expect(wb.sheetNames).toEqual(['Rekapan Bulanan'])

    const raw = sheetToRawRows(wb, 'Rekapan Bulanan')
    expect(String(raw[0][0])).toContain('Rekapan Bulanan')
    expect(String(raw[1][0])).toContain('Periode')
    expect(raw.some((r) => r.includes('Nett Income'))).toBe(true)

    const totalRow = raw[raw.length - 1]
    expect(totalRow[1]).toBe('TOTAL')
    expect(totalRow[7]).toBe(58500000)
  })

  it('exports Belanja Bulanan with distinct Rencana & Realisasi headers and TOTAL row', async () => {
    const rows: MonthlyPurchaseRow[] = [
      {
        id: 'mp-1',
        periodMonth: '2026-11',
        itemId: ITEMS[0].id,
        itemCode: 'ESP01',
        itemName: 'Espresso Blend',
        unitSymbol: 'gr',
        categoryName: 'Biji Kopi',
        qtyProduct: '1 kg',
        plannedQty: 10,
        unitPrice: 180000,
        totalPrice: 1800000,
        budget: 1800000,
        cost: 1750000,
        actualQty: 10,
        transactionDate: '2026-11-05',
        vendor: 'Roastery',
        paidBy: 'Kas',
        notes: null,
        createdAt: '2026-11-05T00:00:00Z',
        updatedAt: '2026-11-05T00:00:00Z',
      },
    ]

    const wb = await roundTripSpecs(buildMonthlyPurchaseExportSheets(rows, '2026-11'))
    expect(wb.sheetNames).toEqual(['Budget 2026'])
    const raw = sheetToRawRows(wb, 'Budget 2026')
    const headerRow = raw.find((r) => r.includes('Rencana Pembelian')) as string[] | undefined
    expect(headerRow).toBeDefined()
    expect(headerRow).toContain('Rencana Pembelian')
    expect(headerRow).toContain('Realisasi Pembelian')
    expect(headerRow?.filter((h) => h === 'QTY Purchase')).toHaveLength(0)

    const totalRow = raw[raw.length - 1]
    expect(totalRow[2]).toBe('TOTAL')
    expect(totalRow[8]).toBe(1800000)
    expect(totalRow[9]).toBe(1750000)
  })

  it('exports Gudang with Data Stok Gudang sheet and TOTAL nilai stok', async () => {
    const rows: WarehouseStockRow[] = [
      {
        id: 'ws-1',
        periodMonth: '2026-11',
        itemId: ITEMS[0].id,
        itemCode: 'ESP01',
        itemName: 'Espresso Blend',
        unitSymbol: 'gr',
        categoryName: 'Biji Kopi',
        routing: 'warehouse',
        openingStock: 5,
        stockIn: 10,
        stockOut: 3,
        endingStock: 12,
        status: 'aman',
        unitPrice: 180000,
        totalValue: 2160000,
        expiryDate: '2027-01-01',
        supplierName: 'Roastery',
        notes: null,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ]

    const wb = await roundTripSpecs(buildWarehouseStockExportSheets(rows, '2026-11'))
    expect(wb.sheetNames).toEqual(['Data Stok Gudang'])
    const raw = sheetToRawRows(wb, 'Data Stok Gudang')
    const totalRow = raw[raw.length - 1]
    expect(totalRow[2]).toBe('TOTAL')
    expect(totalRow[8]).toBe(12)
    expect(totalRow[11]).toBe(2160000)
  })

  it('exports Daily Report per month with all days 1..30 and fixed TOTAL including day 1 & 2', async () => {
    const dailySold = new Array<number>(30).fill(0)
    dailySold[0] = 5 // day 1
    dailySold[1] = 7 // day 2
    dailySold[29] = 8 // day 30
    const matrix: MonthlyDailyMatrix = {
      yearMonth: '2026-11',
      daysInMonth: 30,
      rows: [
        {
          itemId: ITEMS[0].id,
          itemCode: 'ESP01',
          itemName: 'Espresso Blend',
          categoryName: 'Biji Kopi',
          unitSymbol: 'gr',
          dailySold,
          totalSold: 20,
          calibrationQty: 2,
          wasteQty: 1,
          totalConsumption: 23,
        },
      ],
    }

    const wb = await roundTripSpecs(buildDailyMonthlyExportSheets(matrix))
    expect(wb.sheetNames).toEqual(['Daily Report'])
    const raw = sheetToRawRows(wb, 'Daily Report')
    const headers = raw.find((r) => r.includes('TOTAL Terjual')) as string[] | undefined
    expect(headers).toBeDefined()
    expect(headers).toContain('1')
    expect(headers).toContain('2')
    expect(headers).toContain('30')
    expect(headers).toContain('TOTAL Terjual')

    const totalRow = raw[raw.length - 1]
    expect(totalRow[2]).toBe('TOTAL')
    expect(totalRow[4]).toBe(5) // day 1
    expect(totalRow[5]).toBe(7) // day 2
    expect(totalRow[33]).toBe(8) // day 30
    expect(totalRow[34]).toBe(20) // TOTAL Terjual
    expect(totalRow[37]).toBe(23) // Total Pemakaian
  })

  it('exports HPP & Laba Rugi complete table with Aktual + Skenario 40%, Insentif manual, Pajak manual, Laba Bersih', async () => {
    const pnl = buildPnlView({
      recordedRevenue: 50000000,
      comparison40: 20000000,
      items: [
        {
          itemId: ITEMS[0].id,
          itemName: 'Espresso Blend',
          consumedBaseQty: 100,
          weightedAverageCost: 150000,
          actualHpp: 15000000,
        },
      ],
      incentive: 500000,
      tax: 1000000,
      otherExpenses: 5000000,
    })

    const wb = await roundTripSpecs(
      buildPnlExportSheets(pnl, '2026-11', [{ label: 'Listrik & Air', total: 5000000 }]),
    )
    expect(wb.sheetNames).toEqual(['Laba Rugi', 'Rincian HPP Item'])
    const raw = sheetToRawRows(wb, 'Laba Rugi')
    const labels = raw.map((r) => String(r[0] ?? ''))
    expect(labels.some((l) => l.includes('Pendapatan Kotor'))).toBe(true)
    expect(labels.some((l) => l.includes('HPP'))).toBe(true)
    expect(labels.some((l) => l.includes('Laba Kotor'))).toBe(true)
    expect(labels.some((l) => l.includes('Total Pengeluaran Tidak Langsung'))).toBe(true)
    expect(labels.some((l) => l === 'Insentif')).toBe(true)
    expect(labels.some((l) => l === 'Pajak')).toBe(true)

    const netRow = raw[raw.length - 1]
    expect(netRow[0]).toBe('Laba Bersih')
    // Actual: 50M - 15M = 35M gross; insentif manual = 500k; pajak manual = 1M; after = 33.5M; - 5M exp = 28.5M
    expect(netRow[1]).toBe(28500000)
    // Scenario 40%: 50M - 20M = 30M gross; insentif manual = 500k; pajak manual = 1M; after = 28.5M; - 5M exp = 23.5M
    expect(netRow[2]).toBe(23500000)
  })
})

describe('Excel Templates (write-excel-file + read-excel-file)', () => {
  it('generates templates for all 5 menus with Petunjuk sheet and [CONTOH] row that importer skips', async () => {
    const revWb = await roundTripSpecs(buildRevenueTemplateSheets('2026-11'))
    expect(revWb.sheetNames).toEqual(['Rekapan Bulanan', 'Petunjuk'])
    const revParsed = parseRevenueImport(revWb, new Set())
    expect(revParsed.skippedExampleRows).toBe(1)
    expect(revParsed.validRows).toHaveLength(0)

    const purWb = await roundTripSpecs(buildMonthlyPurchaseTemplateSheets('2026-11'))
    expect(purWb.sheetNames).toEqual(['Budget 2026', 'Petunjuk'])
    const purHeaders = sheetToRawRows(purWb, 'Budget 2026')[0] as string[]
    expect(purHeaders).toContain('Rencana Pembelian')
    expect(purHeaders).toContain('Realisasi Pembelian')
    const purParsed = parseMonthlyPurchaseImport(purWb, ITEMS, '2026-11')
    expect(purParsed.skippedExampleRows).toBe(1)
    expect(purParsed.validRows).toHaveLength(0)

    const whWb = await roundTripSpecs(buildWarehouseStockTemplateSheets('2026-11'))
    expect(whWb.sheetNames).toEqual(['Data Stok Gudang', 'Petunjuk'])
    const whParsed = parseWarehouseStockImport(whWb, ITEMS, new Set(), '2026-11')
    expect(whParsed.skippedExampleRows).toBe(1)

    const dailyWb = await roundTripSpecs(buildDailyShiftTemplateSheets('2026-11'))
    expect(dailyWb.sheetNames).toEqual(['Daily Report', 'Petunjuk'])
    const dailyParsed = parseDailyShiftImport(dailyWb, ACTIVE_ITEMS, SHIFTS, '2026-11')
    expect(dailyParsed.skippedExampleRows).toBe(1)

    const pnlWb = await roundTripSpecs(buildPnlExpenseTemplateSheets('2026-11'))
    expect(pnlWb.sheetNames).toEqual(['Pengeluaran Laba Rugi', 'Petunjuk'])
    const pnlParsed = parsePnlExpenseImport(pnlWb, EXPENSE_CATEGORIES, '2026-11')
    expect(pnlParsed.skippedExampleRows).toBe(1)
  })
})

describe('Excel Import Validation', () => {
  it('validates Revenue: accepts valid rows, rejects duplicate month, non-numeric Rp, and negative values', async () => {
    const wb = await makeWorkbook('Rekapan Bulanan', [
      ['Bulan', 'Omzet Moka', 'Tax', 'GoFood', 'Shopee Food', 'Catatan'],
      ['2026-11', 25000000, 2500000, 3500000, 1800000, '[CONTOH] contoh'],
      ['2026-12', 30000000, 3000000, 4000000, 2000000, 'Desember valid'],
      ['2026-10', 20000000, 0, 0, 0, 'Sudah ada di DB'],
      ['2026-12', 10000000, 0, 0, 0, 'Duplikat di file'],
      ['2027-01', 'Rp 15.000.000', -500, 'abc', 0, 'Format salah'],
    ])

    const result = parseRevenueImport(wb, new Set(['2026-10']))
    expect(result.fileError).toBeNull()
    expect(result.skippedExampleRows).toBe(1)
    expect(result.validRows).toHaveLength(1)
    expect(result.validRows[0].data?.periodMonth).toBe('2026-12')
    expect(result.errorRows).toHaveLength(3)
    expect(result.errors.some((e) => e.rowNumber === 4 && e.reason.includes('Duplikat'))).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.reason.includes('Duplikat'))).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 6 && e.column === 'Omzet Moka')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 6 && e.column === 'Tax')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 6 && e.column === 'GoFood')).toBe(true)
  })

  it('validates Belanja Bulanan: rejects wrong period date, unknown item, and over-length text fields', async () => {
    const wb = await makeWorkbook('Budget 2026', [
      [
        'Kode Item',
        'Nama Item',
        'QTY Product',
        'Rencana Pembelian',
        'Harga Satuan',
        'Cost',
        'Realisasi Pembelian',
        'Tanggal Transaksi',
        'Vendor',
        'Paid by',
        'Catatan',
      ],
      ['ESP01', 'Espresso Blend', '1 kg', 10, 185000, 1850000, 10, '2026-11-12', 'Roastery', 'Kas', 'Valid'],
      ['UNKNOWN', 'Tidak Ada', '', 5, 10000, 50000, 5, '2026-10-12', '', '', 'Item & bulan salah'],
      ['MLK01', 'Fresh Milk', '', 12, 20000, 240000, 12, '2026-02-30', '', '', 'Tanggal invalid'],
      [
        'ESP01',
        'Espresso Blend',
        'x'.repeat(101),
        5,
        10000,
        50000,
        5,
        '2026-11-12',
        'v'.repeat(121),
        'p'.repeat(121),
        'n'.repeat(501),
      ],
    ])

    const result = parseMonthlyPurchaseImport(wb, ITEMS, '2026-11')
    expect(result.validRows).toHaveLength(1)
    expect(result.validRows[0].data?.itemId).toBe(ITEMS[0].id)
    expect(result.errorRows).toHaveLength(3)
    expect(result.errors.some((e) => e.rowNumber === 3 && e.column === 'Kode/Nama Item')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 3 && e.column === 'Tanggal Transaksi')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 4 && e.column === 'Tanggal Transaksi')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.column === 'QTY Product')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.column === 'Vendor')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.column === 'Paid by')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.column === 'Catatan')).toBe(true)
  })

  it('validates Gudang: rejects duplicate item, direct-to-bar Buah/Es Batu, and over-length text fields', async () => {
    const wb = await makeWorkbook('Data Stok Gudang', [
      [
        'Kode Barang',
        'Nama Barang',
        'Stok Awal',
        'Barang Keluar',
        'Harga per Unit',
        'Tanggal Kadaluarsa',
        'Nama Pemasok',
        'Catatan',
      ],
      ['ESP01', 'Espresso Blend', 10, 0, 185000, '2027-02-01', 'Roastery', 'Sudah ada'],
      ['MLK01', 'Fresh Milk', 20, 2, 22000, '2026-12-01', 'Dairy Co', 'Valid'],
      ['ICE01', 'Es Batu Kristal', 5, 0, 15000, '', 'Supplier Es', 'Langsung Bar'],
      ['FRT01', 'Jeruk Nipis', 3, 0, 25000, '', 'Supplier Buah', 'Langsung Bar'],
      ['MLK01', 'Fresh Milk', 10, 0, 22000, '', 's'.repeat(121), 'n'.repeat(501)],
    ])

    const result = parseWarehouseStockImport(wb, ITEMS, new Set([ITEMS[0].id]), '2026-11')
    expect(result.validRows).toHaveLength(1)
    expect(result.validRows[0].data?.itemId).toBe(ITEMS[1].id)
    expect(result.errorRows).toHaveLength(4)
    expect(result.errors.some((e) => e.rowNumber === 2 && e.reason.includes('Duplikat'))).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 4 && e.reason.includes('langsung ke Bar'))).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.reason.includes('langsung ke Bar'))).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 6 && e.column === 'Nama Pemasok')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 6 && e.column === 'Catatan')).toBe(true)
  })

  it('validates Daily Report Shift: checks period month, shift code, and duplicate date+shift+item', async () => {
    const wb = await makeWorkbook('Daily Report', [
      ['Tanggal', 'Shift', 'Kode Bahan', 'Nama Bahan', 'Open', 'Masuk', 'Terjual (Sold)', 'Kalibrasi', 'Rusak'],
      ['2026-11-02', 'SHIFT_1', 'ESP01', 'Espresso Blend', 500, 200, 150, 10, 0],
      ['2026-10-02', 'SHIFT_1', 'ESP01', 'Espresso Blend', 500, 0, 100, 0, 0],
      ['2026-11-02', 'SHIFT_9', 'MLK01', 'Fresh Milk', 500, 0, 100, 0, 0],
    ])

    const result = parseDailyShiftImport(wb, ACTIVE_ITEMS, SHIFTS, '2026-11')
    expect(result.validRows).toHaveLength(1)
    expect(result.validRows[0].data?.soldQty).toBe(150)
    expect(result.errorRows).toHaveLength(2)
    expect(result.errors.some((e) => e.rowNumber === 3 && e.column === 'Tanggal')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 4 && e.column === 'Shift')).toBe(true)
  })

  it('validates HPP & Laba Rugi expenses: rejects inactive category, zero nominal, and over-length text fields', async () => {
    const wb = await makeWorkbook('Pengeluaran Laba Rugi', [
      ['Tanggal', 'Kategori Pengeluaran', 'Nominal', 'Referensi Pembayaran', 'Catatan'],
      ['2026-11-10', 'Listrik & Air', 1200000, 'TRF-1', 'PLN'],
      ['2026-11-11', 'Nonaktif', 500000, '', 'Kategori nonaktif'],
      ['2026-11-12', 'Gaji Staf', 0, '', 'Nominal nol'],
      ['2026-11-13', 'Gaji Staf', 500000, 'r'.repeat(101), 'c'.repeat(501)],
    ])

    const result = parsePnlExpenseImport(wb, EXPENSE_CATEGORIES, '2026-11')
    expect(result.validRows).toHaveLength(1)
    expect(result.validRows[0].data?.amount).toBe(1200000)
    expect(result.errorRows).toHaveLength(3)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.column === 'Referensi Pembayaran')).toBe(true)
    expect(result.errors.some((e) => e.rowNumber === 5 && e.column === 'Catatan')).toBe(true)
  })
})
