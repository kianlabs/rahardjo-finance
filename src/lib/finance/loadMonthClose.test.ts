import { describe, expect, it, vi, beforeEach } from 'vitest'

import { pnlNetProfit } from './calc'

const mockRpc = vi.fn()
const mockFrom = vi.fn()
const mockGetGrossRevenue = vi.fn()

vi.mock('../supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
  },
}))

vi.mock('./revenue', () => ({
  getGrossRevenue: (...args: unknown[]) => mockGetGrossRevenue(...args),
  periodDateToYearMonth: (d: string) => d.slice(0, 7),
}))

import { loadMonthClose } from './api'

function setupSupabaseMocks(options: {
  expenses: Array<{ amount: number; expense_categories: { name: string } | null }>
  revenue?: number
  hpp?: number
  monthlyIncentive?: { amount: number; tax_amount?: number | null } | null
}) {
  const revenue = options.revenue ?? 30_000_000
  const hpp = options.hpp ?? 10_000_000

  mockGetGrossRevenue.mockResolvedValue({ data: revenue, error: null })
  mockRpc.mockResolvedValue({
    data: [
      {
        item_id: 'item-1',
        item_name: 'Kopi',
        consumed_base_qty: 100,
        weighted_average_cost: hpp / 100,
        actual_hpp: hpp,
        scenario_40: revenue * 0.4,
        recorded_revenue: revenue,
      },
    ],
    error: null,
  })

  mockFrom.mockImplementation((table: string) => {
    if (table === 'expenses') {
      return {
        select: () => ({
          gte: () => ({
            lt: () => Promise.resolve({ data: options.expenses, error: null }),
          }),
        }),
      }
    }
    if (table === 'monthly_incentives') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({ data: options.monthlyIncentive ?? null, error: null }),
          }),
        }),
      }
    }
    throw new Error(`Unexpected table: ${table}`)
  })
}

describe('loadMonthClose — insentif & pajak manual tanpa fallback persen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('memakai insentif manual sekali dan memisahkan kategori Pajak dari otherExpenses tanpa double-count', async () => {
    // Revenue 30M, HPP 10M -> Gross Profit 20M
    // Insentif manual = 500k (bukan 5% = 1M)
    // Expenses: Gaji 5M, Listrik/Air 1M, Pajak 750k (dari Rekapan, bukan 10% = 2M)
    setupSupabaseMocks({
      revenue: 30_000_000,
      hpp: 10_000_000,
      monthlyIncentive: { amount: 500_000 },
      expenses: [
        { amount: 5_000_000, expense_categories: { name: 'Gaji' } },
        { amount: 1_000_000, expense_categories: { name: 'Listrik/Air' } },
        { amount: 750_000, expense_categories: { name: 'Pajak' } },
      ],
    })

    const res = await loadMonthClose('2026-11')
    expect(res.error).toBeNull()
    expect(res.data).not.toBeNull()

    const pnl = res.data!.pnl
    expect(pnl.grossProfit).toBe(20_000_000)
    // Insentif manual persis 500.000, bukan 5% dari laba kotor (1.000.000)
    expect(pnl.incentive).toBe(500_000)
    // Pajak persis 750.000 (manual), bukan 10% dari laba kotor (2.000.000)
    expect(pnl.tax).toBe(750_000)
    // otherExpenses HANYA Gaji + Listrik/Air = 6.000.000 (Pajak TIDAK ikut dijumlah di sini)
    expect(pnl.otherExpenses).toBe(6_000_000)
    // Laba Bersih = 20M - 500k (insentif) - 750k (pajak) - 6M (operasional) = 12.750.000
    expect(pnlNetProfit(pnl)).toBe(12_750_000)
  })

  it('menghasilkan Insentif = 0 dan Pajak = 0 saat bulan belum memiliki input (tanpa fallback 5% maupun 10%)', async () => {
    setupSupabaseMocks({
      revenue: 30_000_000,
      hpp: 10_000_000,
      monthlyIncentive: null,
      expenses: [
        { amount: 5_000_000, expense_categories: { name: 'Gaji' } },
        { amount: 1_000_000, expense_categories: { name: 'Listrik/Air' } },
      ],
    })

    const res = await loadMonthClose('2026-11')
    expect(res.error).toBeNull()
    const pnl = res.data!.pnl

    expect(pnl.grossProfit).toBe(20_000_000)
    expect(pnl.incentive).toBe(0)
    expect(pnl.tax).toBe(0)
    expect(pnl.otherExpenses).toBe(6_000_000)
    // Laba Bersih = 20M - 0 (insentif) - 0 (pajak) - 6M (operasional) = 14.000.000
    expect(pnlNetProfit(pnl)).toBe(14_000_000)
  })

  it('memakai tax_amount manual dari Laba Rugi tanpa double-count saat diisi bersama insentif', async () => {
    setupSupabaseMocks({
      revenue: 30_000_000,
      hpp: 10_000_000,
      monthlyIncentive: { amount: 500_000, tax_amount: 300_000 },
      expenses: [
        { amount: 5_000_000, expense_categories: { name: 'Gaji' } },
        { amount: 750_000, expense_categories: { name: 'Pajak' } },
      ],
    })

    const res = await loadMonthClose('2026-11')
    expect(res.error).toBeNull()
    expect(res.data?.manualTaxAmount).toBe(300_000)
    expect(res.data?.recapTaxAmount).toBe(750_000)
    expect(res.data?.pnl.incentive).toBe(500_000)
    expect(res.data?.pnl.tax).toBe(300_000)
    expect(res.data?.pnl.otherExpenses).toBe(5_000_000)
    // Laba Bersih = 20M - 500k - 300k - 5M = 14.200.000
    expect(pnlNetProfit(res.data!.pnl)).toBe(14_200_000)
  })
})
