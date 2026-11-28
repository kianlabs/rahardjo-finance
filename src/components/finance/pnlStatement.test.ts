import { describe, expect, it } from 'vitest'

import { buildPnlView, netProfit } from '@/lib/finance/calc'
import type { ExpenseRow } from '@/lib/finance/api'
import { buildPnlStatement, groupMonthExpenses } from './pnlStatement'

describe('pnlStatement — pajak manual tanpa double-count', () => {
  it('mengecualikan kategori Pajak dari groupMonthExpenses agar tidak dobel di Biaya Operasional', () => {
    const expenses: ExpenseRow[] = [
      {
        id: '1',
        categoryId: 'c1',
        categoryName: 'Gaji',
        expenseDate: '2026-11-01',
        amount: 9_985_000,
        paymentReference: 'REKAP-2026-11',
        notes: null,
      },
      {
        id: '2',
        categoryId: 'c2',
        categoryName: 'Pajak',
        expenseDate: '2026-11-01',
        amount: 750_000,
        paymentReference: 'REKAP-2026-11',
        notes: null,
      },
      {
        id: '3',
        categoryId: 'c3',
        categoryName: 'Listrik/Air',
        expenseDate: '2026-11-01',
        amount: 1_194_600,
        paymentReference: 'REKAP-2026-11',
        notes: null,
      },
    ]

    const lines = groupMonthExpenses(expenses, '2026-11')
    expect(lines.map((l) => l.label)).toEqual(['Gaji', 'Listrik/Air'])
    expect(lines.reduce((s, l) => s + l.total, 0)).toBe(11_179_600)
  })

  it('mempertahankan insentif manual dan pajak manual di mode aktual maupun skenario 40% (tanpa 5% atau 10% otomatis)', () => {
    const pnl = buildPnlView({
      recordedRevenue: 50_000_000,
      comparison40: 20_000_000,
      items: [
        {
          itemId: 'i1',
          itemName: 'Kopi',
          consumedBaseQty: 100,
          weightedAverageCost: 150_000,
          actualHpp: 15_000_000,
        },
      ],
      incentive: 500_000,
      tax: 0,
      otherExpenses: 5_000_000,
    })

    const actual = buildPnlStatement(pnl, 'actual')
    expect(actual.tax).toBe(0)
    expect(actual.incentive).toBe(500_000)
    // 50M - 15M = 35M gross; - 500k insentif - 0 pajak - 5M operasional = 29.5M
    expect(netProfit(actual.afterIncentiveAndTax, 5_000_000)).toBe(29_500_000)

    const scenario = buildPnlStatement(pnl, 'scenario')
    expect(scenario.tax).toBe(0)
    expect(scenario.incentive).toBe(500_000)
    // 50M - 20M = 30M gross; - 500k insentif - 0 pajak - 5M operasional = 24.5M
    expect(netProfit(scenario.afterIncentiveAndTax, 5_000_000)).toBe(24_500_000)
  })

  it('menghasilkan insentif 0 di mode aktual dan skenario 40% bila bulan belum diisi insentif', () => {
    const pnl = buildPnlView({
      recordedRevenue: 50_000_000,
      comparison40: 20_000_000,
      items: [
        {
          itemId: 'i1',
          itemName: 'Kopi',
          consumedBaseQty: 100,
          weightedAverageCost: 150_000,
          actualHpp: 15_000_000,
        },
      ],
      otherExpenses: 5_000_000,
    })

    const actual = buildPnlStatement(pnl, 'actual')
    expect(actual.incentive).toBe(0)
    expect(netProfit(actual.afterIncentiveAndTax, 5_000_000)).toBe(30_000_000)

    const scenario = buildPnlStatement(pnl, 'scenario')
    expect(scenario.incentive).toBe(0)
    expect(netProfit(scenario.afterIncentiveAndTax, 5_000_000)).toBe(25_000_000)
  })
})
