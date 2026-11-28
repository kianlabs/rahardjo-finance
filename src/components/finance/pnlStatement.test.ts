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

  it('mempertahankan pajak manual di mode aktual dan skenario 40% (tidak menghitung 10% otomatis)', () => {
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
      incentiveRate: 0.05,
      tax: 0,
      otherExpenses: 5_000_000,
    })

    const actual = buildPnlStatement(pnl, 'actual')
    expect(actual.tax).toBe(0)
    expect(actual.incentive).toBe(1_750_000)
    expect(netProfit(actual.afterIncentiveAndTax, 5_000_000)).toBe(28_250_000)

    const scenario = buildPnlStatement(pnl, 'scenario')
    expect(scenario.tax).toBe(0)
    expect(scenario.incentive).toBe(1_500_000)
    expect(netProfit(scenario.afterIncentiveAndTax, 5_000_000)).toBe(23_500_000)
  })
})
