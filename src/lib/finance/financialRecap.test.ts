import { describe, expect, it } from 'vitest'

import {
  aggregateMonthlyFinancialRecaps,
  calculateOverallFinancialRecapTotal,
  calculateRecapMetrics,
  calculateRecapNettIncome,
  calculateRecapTotalPengeluaran,
  dailyFinancialRecapInputSchema,
  formatProfitPercent,
  hasDuplicateEntryDate,
  parseRecapFieldInput,
  RECAP_SHEET_FIELDS,
  type DailyFinancialRecapRow,
} from './financialRecapModel'

function makeDailyRow(
  overrides: Partial<DailyFinancialRecapRow> & { id: string; entryDate: string },
): DailyFinancialRecapRow {
  const base = {
    omzetMoka: overrides.omzetMoka ?? 0,
    tax: overrides.tax ?? 0,
    gofood: overrides.gofood ?? 0,
    shopeeFood: overrides.shopeeFood ?? 0,
    saldoCash: overrides.saldoCash ?? 0,
    expenseListrikAir: overrides.expenseListrikAir ?? 0,
    expenseWifi: overrides.expenseWifi ?? 0,
    expenseOperasional: overrides.expenseOperasional ?? 0,
    expenseIuran: overrides.expenseIuran ?? 0,
    expenseGaji: overrides.expenseGaji ?? 0,
    expensePajak: overrides.expensePajak ?? 0,
    expenseSewa: overrides.expenseSewa ?? 0,
  }
  return {
    id: overrides.id,
    entryDate: overrides.entryDate,
    periodMonth: overrides.entryDate.slice(0, 7),
    ...base,
    ...calculateRecapMetrics(base),
    notes: overrides.notes ?? null,
    createdAt: '2026-11-28T00:00:00Z',
    updatedAt: '2026-11-28T00:00:00Z',
  }
}

describe('financialRecap (Fase 7 — Rumus Desember)', () => {
  it('menghitung Nett Income = Omzet Moka - Tax + GoFood + Shopee Food', () => {
    expect(
      calculateRecapNettIncome({
        omzetMoka: 38_944_000,
        tax: 3_894_400,
        gofood: 3_937_400,
        shopeeFood: 0,
      }),
    ).toBe(38_987_000)
  })

  it('menghitung Total Pengeluaran termasuk Operasional dan Sewa Tempat (semua 7 kategori)', () => {
    expect(
      calculateRecapTotalPengeluaran({
        expenseOperasional: 3_000_000,
        expenseListrikAir: 1_500_000,
        expenseWifi: 500_000,
        expensePajak: 1_000_000,
        expenseIuran: 407_150,
        expenseGaji: 5_000_000,
        expenseSewa: 0,
      }),
    ).toBe(11_407_150)

    expect(
      calculateRecapTotalPengeluaran({
        expenseOperasional: 1_000_000,
        expenseListrikAir: 500_000,
        expenseWifi: 250_000,
        expensePajak: 0,
        expenseIuran: 100_000,
        expenseGaji: 4_000_000,
        expenseSewa: 2_500_000,
      }),
    ).toBe(8_350_000)
  })

  it('memasukkan Sewa Tempat ke Total Pengeluaran dan menurunkan Laba, Cash Balancing, serta Presentase Profit dengan benar', () => {
    const tanpaSewa = calculateRecapMetrics({
      omzetMoka: 10_000_000,
      tax: 0,
      gofood: 0,
      shopeeFood: 0,
      saldoCash: 5_000_000,
      expenseOperasional: 1_000_000,
      expenseListrikAir: 500_000,
      expenseWifi: 200_000,
      expensePajak: 0,
      expenseIuran: 0,
      expenseGaji: 1_300_000,
      expenseSewa: 0,
    })

    const denganSewa = calculateRecapMetrics({
      omzetMoka: 10_000_000,
      tax: 0,
      gofood: 0,
      shopeeFood: 0,
      saldoCash: 5_000_000,
      expenseOperasional: 1_000_000,
      expenseListrikAir: 500_000,
      expenseWifi: 200_000,
      expensePajak: 0,
      expenseIuran: 0,
      expenseGaji: 1_300_000,
      expenseSewa: 2_000_000,
    })

    expect(tanpaSewa.totalPengeluaran).toBe(3_000_000)
    expect(tanpaSewa.laba).toBe(7_000_000)
    expect(denganSewa.totalPengeluaran).toBe(5_000_000)
    expect(denganSewa.laba).toBe(5_000_000)
    expect(denganSewa.cashBalancing).toBe(5_000_000)
    expect(denganSewa.selisihCashBalancing).toBe(0)
    expect(denganSewa.presentaseProfit).toBeCloseTo(0.5, 6)
  })

  it('mengikuti urutan kolom dan label persis sesuai sheet November client (dengan Shopee Food setelah GoFood)', () => {
    expect(RECAP_SHEET_FIELDS.map((f) => [f.key, f.label, f.kind])).toEqual([
      ['entryDate', 'Tanggal', 'input'],
      ['omzetMoka', 'Omzet Moka', 'input'],
      ['tax', 'Tax', 'input'],
      ['gofood', 'GoFood', 'input'],
      ['shopeeFood', 'Shopee Food', 'input'],
      ['nettIncome', 'Nett Income', 'computed'],
      ['expenseOperasional', 'Operasional', 'input'],
      ['expenseListrikAir', 'Listrik/Air', 'input'],
      ['expenseWifi', 'My Republik', 'input'],
      ['expensePajak', 'Pajak', 'input'],
      ['expenseIuran', 'Iuran', 'input'],
      ['expenseGaji', 'Gaji', 'input'],
      ['expenseSewa', 'Sewa Tempat', 'input'],
      ['totalPengeluaran', 'Total Pengeluaran', 'computed'],
      ['saldoCash', 'Saldo Uang Cash', 'input'],
      ['laba', 'Laba', 'computed'],
      ['cashBalancing', 'Cash Balancing', 'computed'],
      ['selisihCashBalancing', 'Selisih', 'computed'],
      ['presentaseProfit', 'Presentase Profit', 'computed'],
    ])
  })

  it('menghitung Laba, Cash Balancing, Selisih Cash Balancing, dan Presentase Profit untuk angka November', () => {
    const metrics = calculateRecapMetrics({
      omzetMoka: 38_944_000,
      tax: 3_894_400,
      gofood: 3_937_400,
      shopeeFood: 0,
      saldoCash: 27_000_000,
      expenseListrikAir: 1_500_000,
      expenseWifi: 500_000,
      expenseOperasional: 3_000_000,
      expenseIuran: 407_150,
      expenseGaji: 5_000_000,
      expensePajak: 1_000_000,
      expenseSewa: 0,
    })

    expect(metrics.nettIncome).toBe(38_987_000)
    expect(metrics.totalPengeluaran).toBe(11_407_150)
    expect(metrics.laba).toBe(27_579_850)
    expect(metrics.cashBalancing).toBe(27_579_850)
    expect(metrics.selisihCashBalancing).toBe(579_850)
    expect(metrics.presentaseProfit).toBeCloseTo(27_579_850 / 38_987_000, 6)
    expect(formatProfitPercent(metrics.presentaseProfit)).toBe('70,74%')
  })

  it('mengembalikan presentaseProfit null saat Nett Income = 0', () => {
    const metrics = calculateRecapMetrics({
      omzetMoka: 0,
      tax: 0,
      gofood: 0,
      shopeeFood: 0,
      saldoCash: 0,
      expenseListrikAir: 100_000,
      expenseWifi: 0,
      expenseOperasional: 0,
      expenseIuran: 0,
      expenseGaji: 0,
      expensePajak: 0,
      expenseSewa: 0,
    })

    expect(metrics.nettIncome).toBe(0)
    expect(metrics.laba).toBe(-100_000)
    expect(metrics.presentaseProfit).toBeNull()
    expect(formatProfitPercent(metrics.presentaseProfit)).toBe('—')
  })

  it('mengagregasi beberapa hari menjadi satu record rekap bulanan dan TOTAL Presentase Profit = Laba TOTAL / Nett TOTAL (bukan jumlah persen)', () => {
    const rows: DailyFinancialRecapRow[] = [
      // Oktober 2026: Nett 20.000.000, Pengeluaran 5.000.000 => Laba 15.000.000 (75%)
      makeDailyRow({
        id: '1',
        entryDate: '2026-10-01',
        omzetMoka: 20_000_000,
        expenseOperasional: 5_000_000,
        saldoCash: 15_000_000,
      }),
      // November 2026 (2 hari): total Nett 38.987.000, Pengeluaran 11.407.150 => Laba 27.579.850 (70,74%)
      makeDailyRow({
        id: '2',
        entryDate: '2026-11-01',
        omzetMoka: 20_000_000,
        tax: 2_000_000,
        gofood: 2_000_000,
        expenseListrikAir: 1_500_000,
        expenseWifi: 500_000,
        expenseOperasional: 2_000_000,
        expenseIuran: 407_150,
        saldoCash: 15_000_000,
      }),
      makeDailyRow({
        id: '3',
        entryDate: '2026-11-02',
        omzetMoka: 18_944_000,
        tax: 1_894_400,
        gofood: 1_937_400,
        expenseOperasional: 1_000_000,
        expenseGaji: 5_000_000,
        expensePajak: 1_000_000,
        saldoCash: 12_000_000,
      }),
      // Desember 2026: Nett 40.000.000, Pengeluaran 16.000.000 => Laba 24.000.000 (60%)
      makeDailyRow({
        id: '4',
        entryDate: '2026-12-01',
        omzetMoka: 40_000_000,
        expenseOperasional: 6_000_000,
        expenseGaji: 10_000_000,
        saldoCash: 24_000_000,
      }),
    ]

    const monthly = aggregateMonthlyFinancialRecaps(rows)
    expect(monthly).toHaveLength(3)
    expect(monthly.map((m) => m.periodMonth)).toEqual(['2026-12', '2026-11', '2026-10'])

    const nov = monthly.find((m) => m.periodMonth === '2026-11')!
    expect(nov.dayCount).toBe(2)
    expect(nov.omzetMoka).toBe(38_944_000)
    expect(nov.nettIncome).toBe(38_987_000)
    expect(nov.totalPengeluaran).toBe(11_407_150)
    expect(nov.laba).toBe(27_579_850)
    expect(nov.cashBalancing).toBe(27_579_850)
    expect(nov.saldoCash).toBe(27_000_000)
    expect(nov.selisihCashBalancing).toBe(579_850)
    expect(formatProfitPercent(nov.presentaseProfit)).toBe('70,74%')

    const overall = calculateOverallFinancialRecapTotal(monthly)
    expect(overall.monthCount).toBe(3)
    expect(overall.dayCount).toBe(4)
    expect(overall.nettIncome).toBe(98_987_000)
    expect(overall.totalPengeluaran).toBe(32_407_150)
    expect(overall.laba).toBe(66_579_850)
    // Bukan 75% + 70,74% + 60% = 205,74%, melainkan Laba TOTAL / Nett TOTAL = 67,26%
    expect(overall.presentaseProfit).toBeCloseTo(66_579_850 / 98_987_000, 6)
    expect(formatProfitPercent(overall.presentaseProfit)).toBe('67,26%')
  })

  it('memvalidasi input schema harian dan menolak tanggal tidak valid atau angka negatif', () => {
    const valid = dailyFinancialRecapInputSchema.safeParse({
      entryDate: '2026-11-15',
      omzetMoka: 1_000_000,
      tax: 100_000,
      gofood: 250_000,
      shopeeFood: 150_000,
      saldoCash: 1_000_000,
      expenseListrikAir: 50_000,
      expenseWifi: 0,
      expenseOperasional: 100_000,
      expenseIuran: 0,
      expenseGaji: 0,
      expensePajak: 0,
      notes: 'Shift normal',
    })
    expect(valid.success).toBe(true)

    const badDate = dailyFinancialRecapInputSchema.safeParse({
      entryDate: '2026-02-30',
      omzetMoka: 0,
      tax: 0,
      gofood: 0,
      shopeeFood: 0,
      saldoCash: 0,
      expenseListrikAir: 0,
      expenseWifi: 0,
      expenseOperasional: 0,
      expenseIuran: 0,
      expenseGaji: 0,
      expensePajak: 0,
      expenseSewa: 0,
    })
    expect(badDate.success).toBe(false)

    const negative = dailyFinancialRecapInputSchema.safeParse({
      entryDate: '2026-11-15',
      omzetMoka: -1,
      tax: 0,
      gofood: 0,
      shopeeFood: 0,
      saldoCash: 0,
      expenseListrikAir: 0,
      expenseWifi: 0,
      expenseOperasional: 0,
      expenseIuran: 0,
      expenseGaji: 0,
      expensePajak: 0,
      expenseSewa: 0,
    })
    expect(negative.success).toBe(false)
  })

  it('mendeteksi duplikat tanggal dan mem-parse input angka teks', () => {
    const rows = [
      { id: 'a', entryDate: '2026-11-01' },
      { id: 'b', entryDate: '2026-11-02' },
    ]
    expect(hasDuplicateEntryDate(rows, '2026-11-01')).toBe(true)
    expect(hasDuplicateEntryDate(rows, '2026-11-01', 'a')).toBe(false)
    expect(hasDuplicateEntryDate(rows, '2026-11-03')).toBe(false)

    expect(parseRecapFieldInput('')).toBe(0)
    expect(parseRecapFieldInput('1500.50')).toBe(1500.5)
    expect(parseRecapFieldInput('1500,25')).toBe(1500.25)
    expect(Number.isNaN(parseRecapFieldInput('abc'))).toBe(true)
  })
})
