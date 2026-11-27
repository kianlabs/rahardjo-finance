import { describe, expect, it } from 'vitest'

import {
  AUTO_COMPUTED_CATEGORY_MESSAGE,
  budgetLineInputSchema,
  DEFAULT_INDIRECT_EXPENSE_CATEGORIES,
  expenseCategoryInputSchema,
  expenseInputSchema,
  paymentInputSchema,
  percentToRate,
  purchaseInputSchema,
  ratePercentSchema,
  rateToPercent,
} from './schema'

const categoryId = '11111111-1111-4111-8111-111111111111'
const itemId = '22222222-2222-4222-8222-222222222222'
const vendorId = '33333333-3333-4333-8333-333333333333'
const purchaseId = '44444444-4444-4444-8444-444444444444'

describe('finance input schemas', () => {
  it('menerima kategori yang diisi admin dan seluruh kategori default Okt 2025', () => {
    expect(expenseCategoryInputSchema.safeParse({ name: '  Kategori uji  ' }).success).toBe(true)
    expect(DEFAULT_INDIRECT_EXPENSE_CATEGORIES).toEqual(['Listrik/Air', 'Wifi', 'Iuran', 'Gaji', 'Sewa'])
    for (const name of DEFAULT_INDIRECT_EXPENSE_CATEGORIES) {
      expect(expenseCategoryInputSchema.safeParse({ name }).success).toBe(true)
    }
  })

  it.each(['Insentif', 'pajak bulanan', 'PAJAK', 'Biaya Insentif Barista', 'Pajak & Retribusi'])(
    'menolak kategori %s karena dihitung otomatis',
    (name) => {
      const result = expenseCategoryInputSchema.safeParse({ name })
      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.message).toBe(AUTO_COMPUTED_CATEGORY_MESSAGE)
    },
  )
  it('menolak kategori kosong', () => {
    expect(expenseCategoryInputSchema.safeParse({ name: '   ' }).success).toBe(false)
  })

  it('menolak pengeluaran nol atau negatif', () => {
    expect(
      expenseInputSchema.safeParse({
        categoryId,
        expenseDate: '2026-11-17',
        amount: 0,
        paymentReference: '',
        notes: '',
      }).success,
    ).toBe(false)
  })

  it('menerima rencana anggaran nol', () => {
    const parsed = budgetLineInputSchema.safeParse({
      periodMonth: '2026-11',
      categoryId,
      plannedAmount: 0,
    })
    expect(parsed.success).toBe(true)
  })

  it('menerima pembelian dengan harga satuan nol', () => {
    const parsed = purchaseInputSchema.safeParse({
      vendorId,
      purchasedOn: '2026-11-17',
      notes: '',
      lines: [{ itemId, quantity: 1.5, unitPrice: 0 }],
    })
    expect(parsed.success).toBe(true)
  })

  it('menolak pembayaran yang tidak positif', () => {
    expect(
      paymentInputSchema.safeParse({
        purchaseId,
        paidOn: '2026-11-17',
        amount: -1,
        reference: '',
      }).success,
    ).toBe(false)
  })

  it('mengubah persen tampilan menjadi tarif desimal', () => {
    expect(ratePercentSchema.safeParse(5).success).toBe(true)
    expect(ratePercentSchema.safeParse(10).success).toBe(true)
    expect(ratePercentSchema.safeParse(101).success).toBe(false)
    expect(percentToRate(5)).toBe(0.05)
    expect(percentToRate(10)).toBe(0.1)
    expect(rateToPercent(0.05)).toBe(5)
  })
})
