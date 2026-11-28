import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockMaybeSingle = vi.fn()
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }))
const mockSelect = vi.fn(() => ({ eq: mockEq }))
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
  calculateNettIncome,
  createMonthlyRevenue,
  currentJakartaYearMonth,
  getGrossRevenue,
  getMonthlyRevenue,
  hasDuplicatePeriodMonth,
  monthlyRevenueInputSchema,
  parseRevenueFieldInput,
  periodDateToYearMonth,
} from './revenue'

describe('monthly revenue calculation and validation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('calculateNettIncome', () => {
    it('menghitung Omzet Moka - Tax + GoFood + Shopee Food secara akurat (rumus sheet)', () => {
      expect(
        calculateNettIncome({
          omzetMoka: 22500000,
          tax: 2250000,
          gofood: 2800000,
          shopeeFood: 1670854,
        }),
      ).toBe(24720854)
    })

    it('menghitung angka November 2026 = 38.987.000 (Omzet 38.944.000 - Tax 0 + GoFood 43.000 + Shopee 0)', () => {
      expect(
        calculateNettIncome({
          omzetMoka: 38944000,
          tax: 0,
          gofood: 43000,
          shopeeFood: 0,
        }),
      ).toBe(38987000)
    })

    it('mengurangkan Tax bukan menambahkannya saat Tax > 0', () => {
      expect(
        calculateNettIncome({
          omzetMoka: 10000000,
          tax: 1000000,
          gofood: 500000,
          shopeeFood: 250000,
        }),
      ).toBe(9750000)
    })

    it('mengembalikan 0 jika semua komponen 0', () => {
      expect(
        calculateNettIncome({ omzetMoka: 0, tax: 0, gofood: 0, shopeeFood: 0 }),
      ).toBe(0)
    })

    it('membulatkan presisi 2 desimal tanpa floating-point noise', () => {
      expect(
        calculateNettIncome({ omzetMoka: 0.3, tax: 0.1, gofood: 0.2, shopeeFood: 0 }),
      ).toBe(0.4)
    })
  })

  describe('monthlyRevenueInputSchema', () => {
    it('menerima input valid termasuk nilai 0 pada semua komponen', () => {
      const result = monthlyRevenueInputSchema.safeParse({
        periodMonth: '2025-10',
        omzetMoka: 0,
        tax: 0,
        gofood: 0,
        shopeeFood: 0,
        notes: '',
      })
      expect(result.success).toBe(true)
    })

    it('menolak angka negatif pada setiap komponen pendapatan', () => {
      for (const field of ['omzetMoka', 'tax', 'gofood', 'shopeeFood'] as const) {
        const result = monthlyRevenueInputSchema.safeParse({
          periodMonth: '2025-10',
          omzetMoka: 0,
          tax: 0,
          gofood: 0,
          shopeeFood: 0,
          [field]: -1,
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toMatch(/tidak boleh negatif/i)
        }
      }
    })

    it('menolak format bulan yang tidak valid', () => {
      for (const invalidMonth of ['', '2025-00', '2025-13', '25-10', '2025-10-01', 'Oktober 2025']) {
        const result = monthlyRevenueInputSchema.safeParse({
          periodMonth: invalidMonth,
          omzetMoka: 1000,
          tax: 0,
          gofood: 0,
          shopeeFood: 0,
        })
        expect(result.success).toBe(false)
      }
    })

    it('menolak nilai dengan lebih dari 2 angka di belakang koma', () => {
      const result = monthlyRevenueInputSchema.safeParse({
        periodMonth: '2025-10',
        omzetMoka: 1000.123,
        tax: 0,
        gofood: 0,
        shopeeFood: 0,
      })
      expect(result.success).toBe(false)
    })
  })

  describe('duplicate month detection', () => {
    const existing = [
      { id: 'rev-1', periodMonth: '2025-10' },
      { id: 'rev-2', periodMonth: '2025-11' },
    ]

    it('mendeteksi bulan duplikat saat tambah baru', () => {
      expect(hasDuplicatePeriodMonth(existing, '2025-10')).toBe(true)
      expect(hasDuplicatePeriodMonth(existing, '2025-12')).toBe(false)
    })

    it('mengizinkan bulan yang sama milik record yang sedang diedit, tetapi menolak bulan milik record lain', () => {
      expect(hasDuplicatePeriodMonth(existing, '2025-10', 'rev-1')).toBe(false)
      expect(hasDuplicatePeriodMonth(existing, '2025-11', 'rev-1')).toBe(true)
    })

    it('mengembalikan pesan duplikat yang ramah saat DB menolak dengan kode 23505', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } }, error: null })
      mockInsert.mockResolvedValue({
        error: { code: '23505', message: 'duplicate key value violates unique constraint' },
      })

      const res = await createMonthlyRevenue({
        periodMonth: '2025-10',
        omzetMoka: 29220854,
        tax: 0,
        gofood: 0,
        shopeeFood: 0,
      })

      expect(res.success).toBe(false)
      expect(res.error).toMatch(/sudah tercatat/i)
    })
  })

  describe('timezone Asia/Jakarta and helpers', () => {
    it('mengikuti zona waktu Asia/Jakarta saat batas pergantian bulan UTC vs WIB', () => {
      // 2025-10-31 18:00 UTC = 2025-11-01 01:00 WIB (Asia/Jakarta)
      const boundaryDate = new Date('2025-10-31T18:00:00Z')
      expect(currentJakartaYearMonth(boundaryDate)).toBe('2025-11')
    })

    it('mengonversi tanggal DB YYYY-MM-01 menjadi YYYY-MM', () => {
      expect(periodDateToYearMonth('2025-10-01')).toBe('2025-10')
    })

    it('mem-parsing input teks angka termasuk string kosong sebagai 0', () => {
      expect(parseRevenueFieldInput('')).toBe(0)
      expect(parseRevenueFieldInput('  ')).toBe(0)
      expect(parseRevenueFieldInput('29220854')).toBe(29220854)
      expect(parseRevenueFieldInput('1000,50')).toBe(1000.5)
      expect(Number.isNaN(parseRevenueFieldInput('abc'))).toBe(true)
    })
  })

  describe('getMonthlyRevenue dan getGrossRevenue (untuk integrasi Fase 5)', () => {
    it('mengembalikan record dan Nett Income untuk bulan yang tercatat', async () => {
      mockMaybeSingle.mockResolvedValue({
        data: {
          id: 'rev-oct',
          period_month: '2025-10-01',
          omzet_moka: '22500000.00',
          tax: '2250000.00',
          gofood: '2800000.00',
          shopee_food: '1670854.00',
          nett_income: '29220854.00',
          notes: null,
          created_at: '2025-11-01T00:00:00Z',
          updated_at: '2025-11-01T00:00:00Z',
        },
        error: null,
      })

      const monthly = await getMonthlyRevenue('2025-10')
      expect(monthly.error).toBeNull()
      expect(monthly.data?.periodMonth).toBe('2025-10')
      expect(monthly.data?.nettIncome).toBe(29220854)

      const gross = await getGrossRevenue('2025-10')
      expect(gross).toEqual({ data: 29220854, error: null })
    })

    it('mengembalikan null jika bulan belum tercatat', async () => {
      mockMaybeSingle.mockResolvedValue({ data: null, error: null })
      const gross = await getGrossRevenue('2025-09')
      expect(gross).toEqual({ data: null, error: null })
    })

    it('menolak format bulan tidak valid sebelum query ke DB', async () => {
      const gross = await getGrossRevenue('2025-13')
      expect(gross.data).toBeNull()
      expect(gross.error).toMatch(/tidak valid/i)
      expect(mockFrom).not.toHaveBeenCalled()
    })
  })
})
