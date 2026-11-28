import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockOrder = vi.fn()
const mockEq = vi.fn<(...args: unknown[]) => unknown>(() => ({ order: mockOrder }))
const mockSelect = vi.fn(() => ({ eq: mockEq, order: mockOrder }))
const mockInsert = vi.fn()
const mockUpdateSelect = vi.fn()
const mockUpdateEqItem = vi.fn(() => ({ select: mockUpdateSelect }))
const mockUpdateEqPeriod = vi.fn(() => ({ eq: mockUpdateEqItem }))
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEqPeriod }))
const mockDeleteEq = vi.fn()
const mockDelete = vi.fn(() => ({ eq: mockDeleteEq }))
const mockFrom = vi.fn(() => ({
  select: mockSelect,
  insert: mockInsert,
  update: mockUpdate,
  delete: mockDelete,
}))
const mockGetUser = vi.fn()

vi.mock('../supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...(args as [])),
    auth: {
      getUser: () => mockGetUser(),
    },
  },
}))

import type { MonthlyPurchaseReceiptSummary } from '../finance/monthlyPurchaseModel'
import { syncWarehouseStockOutFromDailySold } from './warehouseStock'
import {
  applyDailySoldToWarehouseRows,
  calculateEndingStock,
  calculateWarehouseStockValue,
  classifyItemStockRouting,
  deriveWarehouseStockStatus,
  filterWarehouseIncomingPurchases,
  isDirectToBarItem,
  summarizeWarehouseStocks,
  WAREHOUSE_RESTOCK_THRESHOLD,
  warehouseStockInputSchema,
  type WarehouseStockRow,
} from './warehouseStockModel'

const VALID_ITEM_ID = '11111111-1111-4111-8111-111111111111'

describe('warehouseStock calculations', () => {
  it('menghitung Stok Akhir = Stok Awal + Barang Masuk - Barang Keluar', () => {
    expect(calculateEndingStock(8, 0, 2)).toBe(6)
    expect(calculateEndingStock(5, 10, 3)).toBe(12)
    expect(calculateEndingStock(1, 0, 2)).toBe(-1)
    expect(calculateEndingStock(2.5, 1.25, 0.75)).toBe(3)
    expect(calculateEndingStock(0, 0, 0)).toBe(0)
  })

  it('menentukan status Perlu Restock ketika Stok Akhir <= 2 dan Aman bila > 2', () => {
    expect(WAREHOUSE_RESTOCK_THRESHOLD).toBe(2)
    expect(deriveWarehouseStockStatus(-1)).toBe('restock')
    expect(deriveWarehouseStockStatus(0)).toBe('restock')
    expect(deriveWarehouseStockStatus(2)).toBe('restock')
    expect(deriveWarehouseStockStatus(2.001)).toBe('aman')
    expect(deriveWarehouseStockStatus(6)).toBe('aman')
  })

  it('menghitung Total Nilai Stok = Stok Akhir x Harga per Unit (null jika harga kosong)', () => {
    expect(calculateWarehouseStockValue(6, 25000)).toBe(150000)
    expect(calculateWarehouseStockValue(-1, 20000)).toBe(-20000)
    expect(calculateWarehouseStockValue(6, null)).toBeNull()
    expect(calculateWarehouseStockValue(2.5, 10000.5)).toBe(25001.25)
  })

  it('menjumlahkan Total Nilai Stok dari seluruh baris yang tampil (tidak terpotong)', () => {
    const rows: Pick<WarehouseStockRow, 'endingStock' | 'status' | 'totalValue'>[] = [
      { endingStock: 6, status: 'aman', totalValue: 150000 },
      { endingStock: 2, status: 'restock', totalValue: 40000 },
      { endingStock: -1, status: 'restock', totalValue: -20000 },
      { endingStock: 5, status: 'aman', totalValue: null },
    ]
    expect(summarizeWarehouseStocks(rows)).toEqual({
      totalItems: 4,
      safeCount: 2,
      restockCount: 2,
      negativeCount: 1,
      totalStockValue: 170000,
    })
  })
})

describe('direct-to-bar routing (pengecualian Buah & Es Batu)', () => {
  it('menandai Buah dan Es Batu sebagai langsung ke Bar, item lain ke Gudang', () => {
    expect(classifyItemStockRouting({ name: 'Buah Lemon', categoryName: 'Fresh' })).toBe('bar_direct')
    expect(classifyItemStockRouting({ name: 'Jeruk Sunkist', categoryName: 'Buah' })).toBe('bar_direct')
    expect(classifyItemStockRouting({ name: 'Es Batu Kristal', categoryName: 'Lainnya' })).toBe('bar_direct')
    expect(isDirectToBarItem({ name: 'Es Batu', categoryName: 'Bahan Baku' })).toBe(true)

    expect(classifyItemStockRouting({ name: 'Susu Fresh Milk', categoryName: 'Dairy' })).toBe('warehouse')
    expect(classifyItemStockRouting({ name: 'Biji Espresso', categoryName: 'Biji Kopi' })).toBe('warehouse')
    expect(isDirectToBarItem({ name: 'Sirup Vanilla', categoryName: 'Sirup' })).toBe(false)
    expect(classifyItemStockRouting({ name: 'Sirup Buah Naga', categoryName: 'Sirup' })).toBe('warehouse')
    expect(classifyItemStockRouting({ name: 'Teh Buah Persik', categoryName: 'Teh' })).toBe('warehouse')
    expect(classifyItemStockRouting({ name: 'Bubuk Buah Mangga', categoryName: 'Powder' })).toBe('warehouse')
    expect(classifyItemStockRouting({ name: 'Selai Buah Berry', categoryName: 'Topping' })).toBe('warehouse')
    expect(classifyItemStockRouting({ name: 'Saus Buah', categoryName: 'Sauce' })).toBe('warehouse')
    expect(classifyItemStockRouting({ name: 'Puree Buah Mangga', categoryName: 'Bahan Baku' })).toBe('warehouse')
  })

  it('menyaring Buah dan Es Batu agar tidak masuk sebagai Barang Masuk Gudang', () => {
    const summaries: MonthlyPurchaseReceiptSummary[] = [
      {
        itemId: 'item-milk',
        itemCode: 'MLK01',
        itemName: 'Susu Segar',
        unitSymbol: 'pcs',
        categoryName: 'Dairy',
        periodMonth: '2026-11',
        totalActualQty: 12,
        totalCost: 240000,
        recordCount: 2,
      },
      {
        itemId: 'item-buah',
        itemCode: 'BUH01',
        itemName: 'Buah Jeruk',
        unitSymbol: 'kg',
        categoryName: 'Buah',
        periodMonth: '2026-11',
        totalActualQty: 5,
        totalCost: 100000,
        recordCount: 1,
      },
      {
        itemId: 'item-es',
        itemCode: 'ICE01',
        itemName: 'Es Batu Kristal',
        unitSymbol: 'pak',
        categoryName: 'Operasional',
        periodMonth: '2026-11',
        totalActualQty: 20,
        totalCost: 200000,
        recordCount: 4,
      },
    ]

    const result = filterWarehouseIncomingPurchases(summaries)
    expect(result.warehouseIncoming.get('item-milk')).toBe(12)
    expect(result.warehouseIncoming.has('item-buah')).toBe(false)
    expect(result.warehouseIncoming.has('item-es')).toBe(false)
    expect(result.warehousePurchases.map((item) => item.itemId)).toEqual(['item-milk'])
    expect(result.directToBarItems.map((item) => item.itemId)).toEqual(['item-buah', 'item-es'])
  })
})

describe('applyDailySoldToWarehouseRows (integrasi Fase 4)', () => {
  it('memperbarui Barang Keluar dari Sold dan menghitung ulang Stok Akhir, Status, dan Nilai', () => {
    const baseRow: WarehouseStockRow = {
      id: 'row-1',
      periodMonth: '2026-11',
      itemId: VALID_ITEM_ID,
      itemCode: 'ESP01',
      itemName: 'Biji Espresso',
      unitSymbol: 'pcs',
      categoryName: 'Biji Kopi',
      routing: 'warehouse',
      openingStock: 8,
      stockIn: 2,
      stockOut: 0,
      endingStock: 10,
      status: 'aman',
      unitPrice: 50000,
      totalValue: 500000,
      expiryDate: null,
      supplierName: 'CV Kopi Nusantara',
      notes: null,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    }

    const updated = applyDailySoldToWarehouseRows([baseRow], new Map([[VALID_ITEM_ID, 8]]))
    expect(updated[0].stockOut).toBe(8)
    expect(updated[0].endingStock).toBe(2)
    expect(updated[0].status).toBe('restock')
    expect(updated[0].totalValue).toBe(100000)

    const reset = applyDailySoldToWarehouseRows(updated, new Map())
    expect(reset[0].stockOut).toBe(0)
    expect(reset[0].endingStock).toBe(10)
    expect(reset[0].status).toBe('aman')
    expect(reset[0].totalValue).toBe(500000)
  })
})

describe('warehouseStockInputSchema', () => {
  it('menerima input valid dengan Harga, Kadaluarsa, dan Pemasok kosong', () => {
    const parsed = warehouseStockInputSchema.safeParse({
      periodMonth: '2026-11',
      itemId: VALID_ITEM_ID,
      openingStock: 8,
      stockOut: 2,
      unitPrice: null,
      expiryDate: '',
      supplierName: '',
      notes: '',
    })
    expect(parsed.success).toBe(true)
  })

  it('menolak Barang Keluar negatif dan Harga per Unit negatif', () => {
    expect(
      warehouseStockInputSchema.safeParse({
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        openingStock: 8,
        stockOut: -1,
        unitPrice: 10000,
      }).success,
    ).toBe(false)

    expect(
      warehouseStockInputSchema.safeParse({
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        openingStock: 8,
        stockOut: 2,
        unitPrice: -500,
      }).success,
    ).toBe(false)
  })
})

describe('syncWarehouseStockOutFromDailySold (Fase 4 hook)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('memperbarui stock_out pada warehouse_stocks untuk bulan dan item terkait serta mereset item yang turun ke 0', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } }, error: null })
    mockEq.mockResolvedValueOnce({
      data: [
        { item_id: VALID_ITEM_ID, stock_out: 1 },
        { item_id: '22222222-2222-4222-8222-222222222222', stock_out: 4 },
      ],
      error: null,
    })
    mockUpdateSelect.mockResolvedValue({ data: [{ id: 'row-1' }], error: null })

    const res = await syncWarehouseStockOutFromDailySold('2026-11', [
      { itemId: VALID_ITEM_ID, soldQty: 3.5 },
    ])

    expect(res).toEqual({ success: true, error: null, updatedCount: 2 })
    expect(mockFrom).toHaveBeenCalledWith('warehouse_stocks')
    expect(mockUpdate).toHaveBeenCalledWith({ stock_out: 3.5, updated_by: 'admin-1' })
    expect(mockUpdate).toHaveBeenCalledWith({ stock_out: 0, updated_by: 'admin-1' })
  })

  it('melewati baris yang nilai stock_out-nya tidak berubah (setelah pembulatan) dan item yang tidak ada di gudang', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } }, error: null })
    mockEq.mockResolvedValueOnce({
      data: [
        { item_id: VALID_ITEM_ID, stock_out: '3.500' },
        { item_id: '22222222-2222-4222-8222-222222222222', stock_out: 0 },
        { item_id: '33333333-3333-4333-8333-333333333333', stock_out: 2 },
      ],
      error: null,
    })
    mockUpdateSelect.mockResolvedValue({ data: [{ id: 'row-3' }], error: null })

    const res = await syncWarehouseStockOutFromDailySold('2026-11', [
      { itemId: VALID_ITEM_ID, soldQty: 3.5001 },
      { itemId: '33333333-3333-4333-8333-333333333333', soldQty: 5 },
      { itemId: '44444444-4444-4444-8444-444444444444', soldQty: 10 },
    ])

    expect(res).toEqual({ success: true, error: null, updatedCount: 1 })
    expect(mockUpdate).toHaveBeenCalledTimes(1)
    expect(mockUpdate).toHaveBeenCalledWith({ stock_out: 5, updated_by: 'admin-1' })
    expect(mockUpdateEqItem).toHaveBeenCalledWith('item_id', '33333333-3333-4333-8333-333333333333')
  })

  it('menjalankan pembaruan dalam batch paralel terbatas (maks 10 item per batch) dan berhenti bila ada error', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } }, error: null })
    const existing = Array.from({ length: 25 }, (_, i) => ({
      item_id: `item-${i + 1}`,
      stock_out: 0,
    }))
    const entries = existing.map((row, i) => ({
      itemId: row.item_id,
      soldQty: i + 1,
    }))

    mockEq.mockResolvedValueOnce({ data: existing, error: null })
    let inFlight = 0
    let maxInFlight = 0
    mockUpdateSelect.mockImplementation(async () => {
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      await Promise.resolve()
      inFlight -= 1
      return { data: [{ id: 'ok' }], error: null }
    })

    const res = await syncWarehouseStockOutFromDailySold('2026-11', entries)
    expect(res).toEqual({ success: true, error: null, updatedCount: 25 })
    expect(mockUpdate).toHaveBeenCalledTimes(25)
    expect(maxInFlight).toBe(10)

    vi.clearAllMocks()
    mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } }, error: null })
    mockEq.mockResolvedValueOnce({ data: existing.slice(0, 15), error: null })
    let callCount = 0
    mockUpdateSelect.mockImplementation(async () => {
      callCount += 1
      if (callCount === 3) {
        return { data: null, error: { message: 'row-level security policy violation' } }
      }
      return { data: [{ id: `row-${callCount}` }], error: null }
    })

    const failRes = await syncWarehouseStockOutFromDailySold('2026-11', entries.slice(0, 15))
    expect(failRes.success).toBe(false)
    expect(failRes.error).toMatch(/akses ditolak/i)
    // Batch pertama (10) selesai, batch kedua (5) tidak dimulai
    expect(mockUpdate).toHaveBeenCalledTimes(10)
    expect(failRes.updatedCount).toBe(2)
  })
})
