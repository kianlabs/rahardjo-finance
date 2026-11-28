import { describe, expect, it } from 'vitest'

import { calculateRecapMetrics, type DailyFinancialRecapRow } from './financialRecap'
import {
  deriveMonthlyExpensesFromRecaps,
  deriveMonthlyRevenuesFromRecaps,
  deriveMonthSyncSnapshot,
} from './recapSync'
import { calculateNettIncome } from './revenue'

function makeRecapRow(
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

/**
 * Membangun 30 baris rekap harian untuk 1-30 November 2026 yang totalnya tepat
 * sesuai angka backfill November 2026:
 *   Omzet Moka: 38.944.000, Tax: 0, GoFood: 43.000, Shopee: 0, Nett: 38.987.000
 *   Pengeluaran: Listrik/Air 1.194.600, Wifi 227.550, Operasional 0, Iuran 0, Gaji 9.985.000, Pajak 0
 *   Total Pengeluaran: 11.407.150
 */
function buildNovember2026DailyRecaps(): DailyFinancialRecapRow[] {
  const rows: DailyFinancialRecapRow[] = []
  // 29 hari pertama: 1.300.000/hari = 37.700.000; hari ke-30: 1.244.000 => total 38.944.000
  for (let day = 1; day <= 30; day += 1) {
    const dd = String(day).padStart(2, '0')
    rows.push(
      makeRecapRow({
        id: `nov-${dd}`,
        entryDate: `2026-11-${dd}`,
        omzetMoka: day < 30 ? 1_300_000 : 1_244_000,
        tax: 0,
        gofood: day === 15 ? 43_000 : 0,
        shopeeFood: 0,
        expenseListrikAir: day === 5 ? 1_194_600 : 0,
        expenseWifi: day === 10 ? 227_550 : 0,
        expenseOperasional: 0,
        expenseIuran: 0,
        expenseGaji: day === 25 ? 9_985_000 : 0,
        expensePajak: 0,
        expenseSewa: 0,
      }),
    )
  }
  return rows
}

describe('recapSync — single source of truth (daily_financial_recaps -> monthly_revenues & expenses)', () => {
  it('menurunkan monthly_revenues dan expenses 2026-11 dari 30 baris harian dengan angka backfill persis', () => {
    const novRows = buildNovember2026DailyRecaps()
    expect(novRows).toHaveLength(30)

    const snapshot = deriveMonthSyncSnapshot(novRows, '2026-11')

    expect(snapshot.revenue).toEqual({
      periodMonth: '2026-11',
      omzetMoka: 38_944_000,
      tax: 0,
      gofood: 43_000,
      shopeeFood: 0,
      nettIncome: 38_987_000,
      notes: 'Otomatis dari Rekapan Keuangan',
    })

    // Hanya kategori dengan total > 0 yang dibuatkan baris (CHECK expenses.amount > 0)
    expect(snapshot.expenses).toEqual([
      {
        periodMonth: '2026-11',
        expenseDate: '2026-11-01',
        categoryName: 'Listrik/Air',
        amount: 1_194_600,
        paymentReference: 'REKAP-2026-11',
        notes: 'Otomatis dari Rekapan Keuangan (2026-11)',
      },
      {
        periodMonth: '2026-11',
        expenseDate: '2026-11-01',
        categoryName: 'Wifi',
        amount: 227_550,
        paymentReference: 'REKAP-2026-11',
        notes: 'Otomatis dari Rekapan Keuangan (2026-11)',
      },
      {
        periodMonth: '2026-11',
        expenseDate: '2026-11-01',
        categoryName: 'Gaji',
        amount: 9_985_000,
        paymentReference: 'REKAP-2026-11',
        notes: 'Otomatis dari Rekapan Keuangan (2026-11)',
      },
    ])

    // Kategori 0 tidak boleh ada baris
    const names = snapshot.expenses.map((e) => e.categoryName)
    expect(names).not.toContain('Operasional')
    expect(names).not.toContain('Iuran')
    expect(names).not.toContain('Pajak')
    expect(names).not.toContain('Sewa')

    // Total pengeluaran tepat 11.407.150
    expect(snapshot.totalExpenses).toBe(11_407_150)
  })

  it('menggunakan rumus Nett = Omzet - Tax + GoFood + Shopee Food saat Tax > 0', () => {
    const decRows = [
      makeRecapRow({
        id: 'dec-01',
        entryDate: '2026-12-01',
        omzetMoka: 15_000_000,
        tax: 1_500_000,
        gofood: 2_000_000,
        shopeeFood: 500_000,
      }),
      makeRecapRow({
        id: 'dec-02',
        entryDate: '2026-12-02',
        omzetMoka: 10_000_000,
        tax: 1_000_000,
        gofood: 750_000,
        shopeeFood: 250_000,
      }),
    ]

    const revenues = deriveMonthlyRevenuesFromRecaps(decRows)
    expect(revenues).toHaveLength(1)
    expect(revenues[0]).toMatchObject({
      periodMonth: '2026-12',
      omzetMoka: 25_000_000,
      tax: 2_500_000,
      gofood: 2_750_000,
      shopeeFood: 750_000,
      // 25.000.000 - 2.500.000 + 2.750.000 + 750.000 = 26.000.000 (bukan + tax = 31.000.000)
      nettIncome: 26_000_000,
    })
    expect(revenues[0].nettIncome).toBe(
      calculateNettIncome({
        omzetMoka: 25_000_000,
        tax: 2_500_000,
        gofood: 2_750_000,
        shopeeFood: 750_000,
      }),
    )
  })

  it('memecah seluruh 7 kategori pengeluaran (termasuk Sewa Tempat) per bulan dan melewatkan kategori 0', () => {
    const rows = [
      makeRecapRow({
        id: 'm1-1',
        entryDate: '2026-10-05',
        expenseListrikAir: 500_000,
        expenseWifi: 250_000,
        expenseOperasional: 1_200_000,
        expenseIuran: 100_000,
        expenseGaji: 8_000_000,
        expensePajak: 350_000,
        expenseSewa: 3_000_000,
      }),
      makeRecapRow({
        id: 'm1-2',
        entryDate: '2026-10-20',
        expenseListrikAir: 250_000,
        expenseOperasional: 300_000,
      }),
      makeRecapRow({
        id: 'm2-1',
        entryDate: '2026-12-01',
        omzetMoka: 5_000_000,
        // Semua pengeluaran 0
      }),
    ]

    const expenses = deriveMonthlyExpensesFromRecaps(rows)
    // Bulan 2026-12 tidak menghasilkan baris expenses sama sekali karena semua kategori = 0
    expect(expenses.filter((e) => e.periodMonth === '2026-12')).toEqual([])

    const octExpenses = expenses.filter((e) => e.periodMonth === '2026-10')
    expect(octExpenses).toHaveLength(7)
    expect(octExpenses.every((e) => e.amount > 0)).toBe(true)
    expect(Object.fromEntries(octExpenses.map((e) => [e.categoryName, e.amount]))).toEqual({
      Operasional: 1_500_000,
      'Listrik/Air': 750_000,
      Wifi: 250_000,
      Pajak: 350_000,
      Iuran: 100_000,
      Gaji: 8_000_000,
      Sewa: 3_000_000,
    })
  })

  it('mengembalikan snapshot kosong untuk bulan yang belum memiliki input rekap harian', () => {
    const novRows = buildNovember2026DailyRecaps()
    const emptyMonth = deriveMonthSyncSnapshot(novRows, '2026-12')

    expect(emptyMonth).toEqual({
      periodMonth: '2026-12',
      revenue: null,
      expenses: [],
      totalExpenses: 0,
    })

    expect(deriveMonthlyRevenuesFromRecaps([])).toEqual([])
    expect(deriveMonthlyExpensesFromRecaps([])).toEqual([])
  })
})
