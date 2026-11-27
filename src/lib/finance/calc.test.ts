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

  it('menghitung Laba Kotor, Insentif 5%, Pajak 10%, dan Laba Bersih persis sesuai referensi Okt 2025', () => {
    // Referensi Okt 2025:
    // Pendapatan Kotor (Nett Income Fase 1): 29.220.854
    // HPP Aktual: 16.777.700 -> Laba Kotor: 12.443.154
    // Insentif 5% dari Laba Kotor: 622.157,70
    // Pajak 10% dari Laba Kotor: 1.244.315,40
    // Pengeluaran Tidak Langsung (Listrik/Air, Wifi, Iuran, Gaji, Sewa): 8.725.531,00
    // Total Pengeluaran Tidak Langsung + Insentif + Pajak = 10.592.004,10
    // Laba Bersih = 12.443.154 - 8.725.531 - 622.157,70 - 1.244.315,40 = 1.851.149,90
    const indirectOperatingExpenses = 8725531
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
      incentiveRate: 0.05,
      taxRate: 0.1,
      otherExpenses: indirectOperatingExpenses,
    })

    expect(view.hppStatus).toBe('ready')
    expect(view.actualHpp).toBe(16777700)
    expect(view.grossProfit).toBe(12443154)
    expect(view.incentive).toBe(622157.7)
    expect(view.tax).toBe(1244315.4)
    expect(view.otherExpenses + (view.incentive ?? 0) + (view.tax ?? 0)).toBeCloseTo(10592004.1, 2)
    expect(pnlNetProfit(view)).toBe(1851149.9)
    // Skenario 40% hanya pembanding, tidak mengubah HPP aktual maupun laba kotor
    expect(view.comparison40).toBeCloseTo(11688341.6, 2)
    expect(view.actualHpp).not.toBe(view.comparison40)
  })

  it('menerapkan tarif insentif dan pajak secara global untuk semua bulan (BR-023)', () => {
    const globalRates = { incentiveRate: 0.06, taxRate: 0.11 }
    const oct = buildPnlView({
      recordedRevenue: 20000000,
      comparison40: 8000000,
      items: [{ itemId: 'a', itemName: 'Kopi', consumedBaseQty: 10, weightedAverageCost: 1000000, actualHpp: 10000000 }],
      ...globalRates,
      otherExpenses: 2000000,
    })
    const nov = buildPnlView({
      recordedRevenue: 30000000,
      comparison40: 12000000,
      items: [{ itemId: 'a', itemName: 'Kopi', consumedBaseQty: 15, weightedAverageCost: 1000000, actualHpp: 15000000 }],
      ...globalRates,
      otherExpenses: 3000000,
    })

    expect(oct.incentive).toBe(600000)
    expect(oct.tax).toBe(1100000)
    expect(pnlNetProfit(oct)).toBe(6300000)

    expect(nov.incentive).toBe(900000)
    expect(nov.tax).toBe(1650000)
    expect(pnlNetProfit(nov)).toBe(9450000)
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
