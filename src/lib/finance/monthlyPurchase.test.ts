import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockOrder = vi.fn()
const mockEq = vi.fn(() => ({ order: mockOrder }))
const mockSelect = vi.fn(() => ({ eq: mockEq, order: mockOrder }))
const mockInsert = vi.fn()
const mockUpdateEq = vi.fn()
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }))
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

import {
  createMonthlyPurchase,
  getMonthlyPurchaseRealizedByItem,
} from './monthlyPurchase'
import {
  aggregateRealizedByItem,
  calculateBudget,
  calculateTotalPrice,
  monthlyPurchaseInputSchema,
  parseNumericOrZeroInput,
  parseOptionalNumberInput,
  summarizeMonthlyPurchases,
  type MonthlyPurchaseRow,
} from './monthlyPurchaseModel'

const VALID_ITEM_ID = '11111111-1111-4111-8111-111111111111'
const VALID_ITEM_ID_2 = '22222222-2222-4222-8222-222222222222'

describe('monthly purchases calculation, validation, and Fase 3 aggregation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('calculateTotalPrice dan calculateBudget', () => {
    it('menghitung Ultra UHT: Rencana 120 x Harga Satuan 20.000 = 2.400.000', () => {
      expect(calculateTotalPrice(120, 20000)).toBe(2400000)
      expect(calculateBudget(120, 20000)).toBe(2400000)
    })

    it('mengembalikan null untuk item tanpa Harga Satuan (mis. Buah)', () => {
      expect(calculateTotalPrice(0, null)).toBeNull()
      expect(calculateBudget(2, null)).toBeNull()
    })

    it('membulatkan presisi 2 desimal tanpa floating-point noise', () => {
      expect(calculateTotalPrice(3, 100.1)).toBe(300.3)
    })
  })

  describe('summarizeMonthlyPurchases', () => {
    it('menjumlahkan Total Budget dan Total Cost dari semua baris termasuk Buah tanpa Budget', () => {
      const totals = summarizeMonthlyPurchases([
        // Ultra UHT: Budget 2.400.000, Cost 2.292.000
        { budget: 2400000, cost: 2292000, actualQty: 120 },
        // Salt Bread: Budget 150.000, Cost 120.373
        { budget: 150000, cost: 120373, actualQty: 10 },
        // Strawberry (buah): tanpa Harga Satuan/Budget, Cost 55.800 & 60.000
        { budget: null, cost: 55800, actualQty: 2 },
        { budget: null, cost: 60000, actualQty: 2 },
      ])

      expect(totals.totalBudget).toBe(2550000)
      expect(totals.totalCost).toBe(2528173)
      expect(totals.variance).toBe(-21827)
      expect(totals.itemCount).toBe(4)
      expect(totals.totalActualQty).toBe(134)
    })

    it('menghitung selisih positif saat Cost lebih besar dari Budget (seperti Nov di Sheets)', () => {
      const totals = summarizeMonthlyPurchases([
        { budget: 14673510, cost: 16221892, actualQty: 50 },
      ])
      expect(totals.totalBudget).toBe(14673510)
      expect(totals.totalCost).toBe(16221892)
      expect(totals.variance).toBe(1548382)
    })
  })

  describe('monthlyPurchaseInputSchema', () => {
    it('menerima record lengkap termasuk tanggal transaksi di luar bulan periode (mis. 30/10 di periode Nov)', () => {
      const result = monthlyPurchaseInputSchema.safeParse({
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        qtyProduct: '120 pcs',
        plannedQty: 120,
        unitPrice: 20000,
        cost: 2292000,
        actualQty: 120,
        transactionDate: '2026-10-30',
        vendor: 'Agen Susu',
        paidBy: 'Finance',
        notes: 'Pembelian awal untuk stok November',
      })
      expect(result.success).toBe(true)
    })

    it('menerima record Buah tanpa Harga Satuan (unitPrice = null) dengan Cost diisi langsung', () => {
      const result = monthlyPurchaseInputSchema.safeParse({
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        qtyProduct: '',
        plannedQty: 0,
        unitPrice: null,
        cost: 55800,
        actualQty: 2,
        transactionDate: '2026-11-06',
        vendor: 'Pasar Buah',
        paidBy: 'Kas Kecil',
        notes: '',
      })
      expect(result.success).toBe(true)
    })

    it('menolak nilai negatif pada Rencana, Harga Satuan, Cost, dan Realisasi', () => {
      for (const patch of [
        { plannedQty: -1 },
        { unitPrice: -100 },
        { cost: -500 },
        { actualQty: -2 },
      ]) {
        const result = monthlyPurchaseInputSchema.safeParse({
          periodMonth: '2026-11',
          itemId: VALID_ITEM_ID,
          plannedQty: 10,
          unitPrice: 1000,
          cost: 10000,
          actualQty: 10,
          ...patch,
        })
        expect(result.success).toBe(false)
      }
    })

    it('menolak itemId yang bukan UUID valid', () => {
      const result = monthlyPurchaseInputSchema.safeParse({
        periodMonth: '2026-11',
        itemId: '',
        plannedQty: 10,
        unitPrice: 1000,
        cost: 10000,
        actualQty: 10,
      })
      expect(result.success).toBe(false)
    })
  })

  describe('input parsing helpers', () => {
    it('mem-parsing angka opsional (kosong -> null)', () => {
      expect(parseOptionalNumberInput('')).toBeNull()
      expect(parseOptionalNumberInput('   ')).toBeNull()
      expect(parseOptionalNumberInput('20000')).toBe(20000)
      expect(parseOptionalNumberInput('120,5')).toBe(120.5)
      expect(Number.isNaN(parseOptionalNumberInput('abc'))).toBe(true)
    })

    it('mem-parsing angka default nol (kosong -> 0)', () => {
      expect(parseNumericOrZeroInput('')).toBe(0)
      expect(parseNumericOrZeroInput('120')).toBe(120)
      expect(Number.isNaN(parseNumericOrZeroInput('xyz'))).toBe(true)
    })
  })

  describe('aggregateRealizedByItem & getMonthlyPurchaseRealizedByItem (Fase 3)', () => {
    const sampleRows: MonthlyPurchaseRow[] = [
      {
        id: 'mp-1',
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        itemCode: 'BH-STR',
        itemName: 'Strawberry',
        unitSymbol: 'kg',
        categoryName: 'Buah',
        qtyProduct: null,
        plannedQty: 0,
        unitPrice: null,
        totalPrice: null,
        budget: null,
        cost: 55800,
        actualQty: 1.5,
        transactionDate: '2026-11-06',
        vendor: 'Pasar',
        paidBy: 'Kas',
        notes: null,
        createdAt: '2026-11-06T00:00:00Z',
        updatedAt: '2026-11-06T00:00:00Z',
      },
      {
        id: 'mp-2',
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        itemCode: 'BH-STR',
        itemName: 'Strawberry',
        unitSymbol: 'kg',
        categoryName: 'Buah',
        qtyProduct: null,
        plannedQty: 0,
        unitPrice: null,
        totalPrice: null,
        budget: null,
        cost: 60000,
        actualQty: 2,
        transactionDate: '2026-11-09',
        vendor: 'Pasar',
        paidBy: 'Kas',
        notes: null,
        createdAt: '2026-11-09T00:00:00Z',
        updatedAt: '2026-11-09T00:00:00Z',
      },
      {
        id: 'mp-3',
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID_2,
        itemCode: 'BB-UHT',
        itemName: 'Ultra UHT',
        unitSymbol: 'pcs',
        categoryName: 'Dairy',
        qtyProduct: '120 pcs',
        plannedQty: 120,
        unitPrice: 20000,
        totalPrice: 2400000,
        budget: 2400000,
        cost: 2292000,
        actualQty: 120,
        transactionDate: '2026-10-30',
        vendor: 'Agen',
        paidBy: 'Finance',
        notes: null,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ]

    it('menggabungkan Realisasi Pembelian per item dalam satu bulan beserta kategori & satuan', () => {
      const grouped = aggregateRealizedByItem(sampleRows, '2026-11')
      expect(grouped).toHaveLength(2)
      expect(grouped[0]).toEqual({
        itemId: VALID_ITEM_ID,
        itemCode: 'BH-STR',
        itemName: 'Strawberry',
        unitSymbol: 'kg',
        categoryName: 'Buah',
        periodMonth: '2026-11',
        totalActualQty: 3.5,
        totalCost: 115800,
        recordCount: 2,
      })
      expect(grouped[1]).toEqual({
        itemId: VALID_ITEM_ID_2,
        itemCode: 'BB-UHT',
        itemName: 'Ultra UHT',
        unitSymbol: 'pcs',
        categoryName: 'Dairy',
        periodMonth: '2026-11',
        totalActualQty: 120,
        totalCost: 2292000,
        recordCount: 1,
      })
    })

    it('mengembalikan agregasi dari query Supabase untuk bulan tertentu', async () => {
      mockOrder.mockResolvedValue({
        data: [
          {
            id: 'mp-1',
            period_month: '2026-11-01',
            item_id: VALID_ITEM_ID_2,
            qty_product: '120 pcs',
            planned_qty: '120.000',
            unit_price: '20000.00',
            total_price: '2400000.00',
            budget: '2400000.00',
            cost: '2292000.00',
            actual_qty: '120.000',
            transaction_date: '2026-10-30',
            vendor: 'Agen',
            paid_by: 'Finance',
            notes: null,
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
            items: {
              code: 'BB-UHT',
              name: 'Ultra UHT',
              units: { symbol: 'pcs', name: 'Pcs' },
              categories: { name: 'Dairy' },
            },
          },
        ],
        error: null,
      })

      const res = await getMonthlyPurchaseRealizedByItem('2026-11')
      expect(res.error).toBeNull()
      expect(res.data).toHaveLength(1)
      expect(res.data?.[0]?.totalActualQty).toBe(120)
      expect(res.data?.[0]?.unitSymbol).toBe('pcs')
    })

    it('menolak createMonthlyPurchase jika RLS menolak akses (BARISTA)', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'barista-1' } }, error: null })
      mockInsert.mockResolvedValue({
        error: { message: 'new row violates row-level security policy' },
      })

      const res = await createMonthlyPurchase({
        periodMonth: '2026-11',
        itemId: VALID_ITEM_ID,
        plannedQty: 10,
        unitPrice: 20000,
        cost: 200000,
        actualQty: 10,
      })

      expect(res.success).toBe(false)
      expect(res.error).toMatch(/akses ditolak/i)
    })
  })
})
