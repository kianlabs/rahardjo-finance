import { describe, expect, it } from 'vitest'

import {
  budgetRemaining,
  buildPnlView,
  isTaxExpenseCategory,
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
      incentive: 0,
      tax: 0,
      otherExpenses: 40,
    })

    expect(view.hppStatus).toBe('empty')
    expect(view.actualHpp).toBeNull()
    expect(view.grossProfit).toBeNull()
    expect(view.incentive).toBe(0)
    expect(view.tax).toBe(0)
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
      incentive: 0,
      tax: 0,
      otherExpenses: 0,
    })

    expect(view.hppStatus).toBe('missing_cost')
    expect(view.actualHpp).toBeNull()
    expect(view.grossProfit).toBeNull()
    expect(view.missingItemIds).toEqual(['tanpa-biaya'])
  })

  it('menghitung laba kotor, insentif manual, dan pajak manual (tanpa fallback 5% maupun 10%)', () => {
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
      incentive: 15000,
      tax: 20000,
      otherExpenses: 40,
    })

    expect(view.hppStatus).toBe('ready')
    expect(view.actualHpp).toBe(7000)
    expect(view.grossProfit).toBe(243000)
    // Insentif manual persis 15.000, bukan 5% dari laba kotor (12.150)
    expect(view.incentive).toBe(15000)
    // Pajak manual persis 20.000, bukan 10% dari laba kotor (24.300)
    expect(view.tax).toBe(20000)
    expect(view.profitAfterIncentiveAndTax).toBe(208000)
    expect(pnlNetProfit(view)).toBe(207960)
  })

  it('menetapkan insentif 0 dan pajak 0 jika tidak ada input (tanpa fallback 5% maupun 10%)', () => {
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
      otherExpenses: 40,
    })

    expect(view.grossProfit).toBe(243000)
    expect(view.incentive).toBe(0)
    expect(view.tax).toBe(0)
    expect(view.profitAfterIncentiveAndTax).toBe(243000)
    expect(pnlNetProfit(view)).toBe(242960)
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
      incentive: 0,
      tax: 0,
      otherExpenses: 0,
    })

    expect(view.hppStatus).toBe('ready')
    expect(view.actualHpp).toBe(0)
    expect(view.grossProfit).toBe(100)
    expect(view.incentive).toBe(0)
    expect(view.tax).toBe(0)
  })

  it('menghitung Laba Kotor, Insentif manual, Pajak manual, dan Laba Bersih persis sesuai rumus', () => {
    // Pendapatan Kotor: 29.220.854
    // HPP Aktual: 16.777.700 -> Laba Kotor: 12.443.154
    // Insentif manual: 500.000
    // Pajak manual dari Rekapan: 1.000.000
    // Pengeluaran Tidak Langsung (selain Pajak): 8.725.531,00
    // Laba Bersih = 12.443.154 - 8.725.531 - 500.000 - 1.000.000 = 2.217.623
    const indirectOperatingExpenses = 8725531
    const manualIncentive = 500000
    const manualTax = 1000000
    const view = buildPnlView({
      recordedRevenue: 29220854,
      comparison40: 29220854 * 0.4,
      items: [
        {
          itemId: 'okt-total',
          itemName: 'Total Bahan Okt 2025',
          consumedBaseQty: 1,
          weightedAverageCost: 16777700,
          actualHpp: 16777700,
        },
      ],
      incentive: manualIncentive,
      tax: manualTax,
      otherExpenses: indirectOperatingExpenses,
    })

    expect(view.hppStatus).toBe('ready')
    expect(view.actualHpp).toBe(16777700)
    expect(view.grossProfit).toBe(12443154)
    expect(view.incentive).toBe(500000)
    expect(view.tax).toBe(1000000)
    expect(view.otherExpenses + view.incentive + view.tax).toBeCloseTo(10225531, 2)
    expect(pnlNetProfit(view)).toBe(2217623)
    // Skenario 40% hanya pembanding, tidak mengubah HPP aktual maupun laba kotor
    expect(view.comparison40).toBeCloseTo(11688341.6, 2)
    expect(view.actualHpp).not.toBe(view.comparison40)
  })

  it('menerapkan insentif manual dan pajak manual secara independen per bulan', () => {
    const oct = buildPnlView({
      recordedRevenue: 20000000,
      comparison40: 8000000,
      items: [{ itemId: 'a', itemName: 'Kopi', consumedBaseQty: 10, weightedAverageCost: 1000000, actualHpp: 10000000 }],
      incentive: 600000,
      tax: 500000,
      otherExpenses: 2000000,
    })
    const nov = buildPnlView({
      recordedRevenue: 30000000,
      comparison40: 12000000,
      items: [{ itemId: 'a', itemName: 'Kopi', consumedBaseQty: 15, weightedAverageCost: 1000000, actualHpp: 15000000 }],
      incentive: 0,
      tax: 0,
      otherExpenses: 3000000,
    })

    expect(oct.incentive).toBe(600000)
    expect(oct.tax).toBe(500000)
    expect(pnlNetProfit(oct)).toBe(6900000)

    expect(nov.incentive).toBe(0)
    expect(nov.tax).toBe(0)
    expect(pnlNetProfit(nov)).toBe(12000000)
  })

  it('mengenali kategori Pajak secara case-insensitive', () => {
    expect(isTaxExpenseCategory('Pajak')).toBe(true)
    expect(isTaxExpenseCategory(' pajak ')).toBe(true)
    expect(isTaxExpenseCategory('PAJAK')).toBe(true)
    expect(isTaxExpenseCategory('Gaji')).toBe(false)
    expect(isTaxExpenseCategory('Listrik/Air')).toBe(false)
    expect(isTaxExpenseCategory(null)).toBe(false)
    expect(isTaxExpenseCategory(undefined)).toBe(false)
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
