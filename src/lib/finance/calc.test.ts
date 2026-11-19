import { describe, expect, it } from 'vitest'

import {
  budgetRemaining,
  buildPnlView,
  lineAmount,
  netProfit,
  pnlNetProfit,
  purchaseSettlement,
  sumAmounts,
} from './calc'
import { readNumeric } from './money'

describe('budget and purchase amounts', () => {
  it('menunjukkan sisa negatif ketika aktual melebihi rencana', () => {
    expect(budgetRemaining(10, 40)).toBe(-30)
    expect(budgetRemaining(100, 40)).toBe(60)
  })

  it('memisahkan kurang bayar dan lebih bayar tanpa menekan sisa ke bawah nol secara diam-diam', () => {
    expect(purchaseSettlement(11500, 1000)).toEqual({ outstanding: 10500, overpaid: 0 })
    expect(purchaseSettlement(11500, 11500)).toEqual({ outstanding: 0, overpaid: 0 })
    expect(purchaseSettlement(11500, 12000)).toEqual({ outstanding: 0, overpaid: 500 })
  })

  it('menghitung total baris dari jumlah dan harga', () => {
    expect(lineAmount(2, 5000)).toBe(10000)
    expect(sumAmounts([10000, 1500])).toBe(11500)
  })
})

describe('buildPnlView', () => {
  it('tidak menghitung laba ketika tidak ada konsumsi', () => {
    const view = buildPnlView({
      recordedRevenue: 250000,
      comparison40: 100000,
      items: [],
      incentiveRate: 0.05,
      taxRate: 0.1,
      otherExpenses: 40,
    })

    expect(view.hppStatus).toBe('empty')
    expect(view.actualHpp).toBeNull()
    expect(view.grossProfit).toBeNull()
    expect(view.incentive).toBeNull()
    expect(view.tax).toBeNull()
    expect(view.profitAfterIncentiveAndTax).toBeNull()
    expect(view.comparison40).toBe(100000)
    expect(view.otherExpenses).toBe(40)
  })

  it('tidak menghitung laba ketika ada konsumsi tanpa biaya perolehan', () => {
    const view = buildPnlView({
      recordedRevenue: 250000,
      comparison40: 100000,
      items: [
        {
          itemId: 'berbiaya',
          itemName: 'Bahan berbiaya',
          consumedBaseQty: 4,
          weightedAverageCost: 1750,
          actualHpp: 7000,
        },
        {
          itemId: 'tanpa-biaya',
          itemName: 'Bahan tanpa penerimaan',
          consumedBaseQty: 3,
          weightedAverageCost: null,
          actualHpp: null,
        },
      ],
      incentiveRate: 0.05,
      taxRate: 0.1,
      otherExpenses: 0,
    })

    expect(view.hppStatus).toBe('missing_cost')
    expect(view.actualHpp).toBeNull()
    expect(view.grossProfit).toBeNull()
    expect(view.missingItemIds).toEqual(['tanpa-biaya'])
  })

  it('menghitung laba kotor dari omzet tercatat dikurangi HPP aktual', () => {
    const view = buildPnlView({
      recordedRevenue: 250000,
      comparison40: 100000,
      items: [
        {
          itemId: 'berbiaya',
          itemName: 'Bahan berbiaya',
          consumedBaseQty: 4,
          weightedAverageCost: 1750,
          actualHpp: 7000,
        },
      ],
      incentiveRate: 0.05,
      taxRate: 0.1,
      otherExpenses: 40,
    })

    expect(view.hppStatus).toBe('ready')
    expect(view.actualHpp).toBe(7000)
    expect(view.grossProfit).toBe(243000)
    expect(view.incentive).toBe(12150)
    expect(view.tax).toBe(24300)
    expect(view.profitAfterIncentiveAndTax).toBe(206550)
    expect(view.profitAfterIncentiveAndTax).not.toBe(206550 - view.otherExpenses)
  })

  it('menganggap biaya perolehan nol sebagai HPP aktual nol', () => {
    const view = buildPnlView({
      recordedRevenue: 100,
      comparison40: 40,
      items: [
        {
          itemId: 'gratis',
          itemName: 'Bahan harga nol',
          consumedBaseQty: 2,
          weightedAverageCost: 0,
          actualHpp: 0,
        },
      ],
      incentiveRate: null,
      taxRate: null,
      otherExpenses: 0,
    })

    expect(view.hppStatus).toBe('ready')
    expect(view.actualHpp).toBe(0)
    expect(view.grossProfit).toBe(100)
    expect(view.incentive).toBeNull()
  })
})

describe('readNumeric', () => {
  it('membaca numeric Supabase yang datang sebagai teks', () => {
    expect(readNumeric('1750.00')).toBe(1750)
    expect(readNumeric(null)).toBeNull()
    expect(readNumeric('')).toBeNull()
  })
  it('menghitung laba bersih = laba kotor - insentif - pajak - biaya operasional', () => {
    expect(netProfit(206550, 40)).toBe(206510)
    expect(netProfit(100, 250)).toBe(-150)
    expect(netProfit(null, 40)).toBeNull()
    expect(pnlNetProfit({ profitAfterIncentiveAndTax: 206550, otherExpenses: 40 })).toBe(206510)
    expect(pnlNetProfit({ profitAfterIncentiveAndTax: null, otherExpenses: 0 })).toBeNull()
  })
})
