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
  settings?: Array<{ key: string; numeric_value: number }>
}) {
  const revenue = options.revenue ?? 30_000_000
  const hpp = options.hpp ?? 10_000_000
  const settings = options.settings ?? [
    { key: 'incentive_rate', numeric_value: 0.05 },
    { key: 'tax_rate', numeric_value: 0.1 },
  ]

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
    if (table === 'application_settings') {
      return {
        select: () => Promise.resolve({ data: settings, error: null }),
      }
    }
    throw new Error(`Unexpected table: ${table}`)
  })
}

describe('loadMonthClose — pajak manual tanpa double-count', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('memisahkan kategori Pajak dari otherExpenses sehingga tidak terpotong dua kali', async () => {
    // Revenue 30M, HPP 10M -> Gross Profit 20M
    // Insentif 5% = 1M (otomatis)
    // Expenses: Gaji 5M, Listrik/Air 1M, Pajak 750k (dari Rekapan)
    // tax_rate 10% di DB HARUS diabaikan!
    setupSupabaseMocks({
      revenue: 30_000_000,
      hpp: 10_000_000,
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
    expect(pnl.incentive).toBe(1_000_000)
    // Pajak persis 750.000 (manual), bukan 2.000.000 (10%)
    expect(pnl.tax).toBe(750_000)
    // otherExpenses HANYA Gaji + Listrik/Air = 6.000.000 (Pajak TIDAK ikut dijumlah di sini)
    expect(pnl.otherExpenses).toBe(6_000_000)
    // Laba Bersih = 20M - 1M (insentif) - 750k (pajak) - 6M (operasional) = 12.250.000
    expect(pnlNetProfit(pnl)).toBe(12_250_000)
  })

  it('menghasilkan Pajak = 0 saat bulan tidak memiliki baris expenses kategori Pajak (tanpa fallback 10%)', async () => {
    setupSupabaseMocks({
      revenue: 30_000_000,
      hpp: 10_000_000,
      expenses: [
        { amount: 5_000_000, expense_categories: { name: 'Gaji' } },
        { amount: 1_000_000, expense_categories: { name: 'Listrik/Air' } },
      ],
    })

    const res = await loadMonthClose('2026-11')
    expect(res.error).toBeNull()
    const pnl = res.data!.pnl

    expect(pnl.grossProfit).toBe(20_000_000)
    expect(pnl.incentive).toBe(1_000_000)
    expect(pnl.tax).toBe(0)
    expect(pnl.otherExpenses).toBe(6_000_000)
    // Laba Bersih = 20M - 1M (insentif) - 0 (pajak) - 6M (operasional) = 13.000.000
    expect(pnlNetProfit(pnl)).toBe(13_000_000)
  })
})
