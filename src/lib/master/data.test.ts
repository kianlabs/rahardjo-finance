import { describe, expect, it, vi } from 'vitest'

// Klien Supabase palsu: merekam tabel + payload yang dikirim, tanpa jaringan.
// Memastikan fungsi barista TIDAK PERNAH mengirim kolom keuangan
// (default_unit_cost, monthly_usage_limit) ke database.
const mockInsert = vi.fn()
const mockUpdate = vi.fn()
const mockEq = vi.fn()

vi.mock('../supabase', () => ({
  supabase: {
    from: (table: string) => ({
      insert: (payload: unknown) => {
        mockInsert(table, payload)
        return Promise.resolve({ error: null })
      },
      update: (payload: unknown) => {
        mockUpdate(table, payload)
        return {
          eq: (...args: unknown[]) => {
            mockEq(table, args)
            return Promise.resolve({ error: null })
          },
        }
      },
    }),
    rpc: () => Promise.resolve({ data: [], error: null }),
  },
}))

import { createItemBasic, updateItem, updateItemBasic } from './data'

describe('master data barista (data layer)', () => {
  it('updateItemBasic tidak mengirim harga acuan dan batas pemakaian', async () => {
    mockUpdate.mockClear()
    mockEq.mockClear()
    const result = await updateItemBasic('item-1', {
      code: 'biji01',
      name: 'Biji Espresso',
      categoryId: 'cat-1',
      baseUnitId: 'gr-1',
      minStockAlert: 100,
    })
    expect(result.success).toBe(true)
    expect(mockUpdate).toHaveBeenCalledTimes(1)
    const [table, payload] = mockUpdate.mock.calls[0] as [string, Record<string, unknown>]
    expect(table).toBe('items')
    expect(payload).toEqual({
      code: 'BIJI01',
      name: 'Biji Espresso',
      category_id: 'cat-1',
      base_unit_id: 'gr-1',
      min_stock_alert: 100,
    })
    expect('default_unit_cost' in payload).toBe(false)
    expect('monthly_usage_limit' in payload).toBe(false)
    expect(mockEq).toHaveBeenCalledWith('items', ['id', 'item-1'])
  })

  it('createItemBasic tidak mengirim harga acuan dan batas pemakaian', async () => {
    mockInsert.mockClear()
    const result = await createItemBasic({
      code: 'susu01',
      name: 'Susu Segar',
      categoryId: 'cat-1',
      baseUnitId: 'ml-1',
      minStockAlert: 0,
    })
    expect(result.success).toBe(true)
    expect(mockInsert).toHaveBeenCalledTimes(1)
    const [table, payload] = mockInsert.mock.calls[0] as [string, Record<string, unknown>]
    expect(table).toBe('items')
    expect(payload).toEqual({
      code: 'SUSU01',
      name: 'Susu Segar',
      category_id: 'cat-1',
      base_unit_id: 'ml-1',
      min_stock_alert: 0,
    })
    expect('default_unit_cost' in payload).toBe(false)
    expect('monthly_usage_limit' in payload).toBe(false)
  })

  it('updateItem (admin) tetap mengirim harga acuan dan batas pemakaian', async () => {
    mockUpdate.mockClear()
    const result = await updateItem('item-1', {
      code: 'biji01',
      name: 'Biji Espresso',
      categoryId: 'cat-1',
      baseUnitId: 'gr-1',
      minStockAlert: 100,
      defaultUnitCost: 220,
      monthlyUsageLimit: 5000,
    })
    expect(result.success).toBe(true)
    const [, payload] = mockUpdate.mock.calls[0] as [string, Record<string, unknown>]
    expect(payload.default_unit_cost).toBe(220)
    expect(payload.monthly_usage_limit).toBe(5000)
  })

  it('updateItemBasic menolak input tidak valid tanpa menyentuh database', async () => {
    mockUpdate.mockClear()
    const result = await updateItemBasic('item-1', {
      code: 'BIJI 01',
      name: 'Biji Espresso',
      categoryId: 'cat-1',
      baseUnitId: 'gr-1',
      minStockAlert: 0,
    })
    expect(result.success).toBe(false)
    expect(mockUpdate).not.toHaveBeenCalled()
  })
})
