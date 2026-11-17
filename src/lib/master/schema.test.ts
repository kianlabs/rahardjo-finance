import { describe, expect, it } from 'vitest'

import {
  categoryInputSchema,
  conversionInputSchema,
  itemInputSchema,
  unitInputSchema,
  vendorInputSchema,
} from './schema'

describe('master data input', () => {
  it('menerima kategori dengan nama', () => {
    expect(categoryInputSchema.safeParse({ name: ' Biji ', description: '' }).success).toBe(true)
  })

  it('menolak satuan tanpa simbol', () => {
    const result = unitInputSchema.safeParse({ name: 'Kilogram', symbol: ' ' })
    expect(result.success).toBe(false)
  })

  it('menerima vendor hanya dengan nama', () => {
    expect(
      vendorInputSchema.safeParse({ name: 'Sumber Rasa', contactPerson: '', phone: '', address: '' }).success
    ).toBe(true)
  })

  it('menolak kode item yang berisi spasi', () => {
    const result = itemInputSchema.safeParse({
      code: 'BIJI 01',
      name: 'Biji Espresso',
      categoryId: 'cat',
      baseUnitId: 'gr',
      minStockAlert: 0,
      defaultUnitCost: 0,
      monthlyUsageLimit: null,
    })
    expect(result.success).toBe(false)
  })

  it('menolak konversi ke satuan yang sama dengan satuan dasar', () => {
    const result = conversionInputSchema.safeParse({
      itemId: 'item',
      fromUnitId: 'gr',
      baseUnitId: 'gr',
      multiplier: 1,
    })
    expect(result.success).toBe(false)
  })

  it('menerima konversi pembelian ke satuan dasar', () => {
    const result = conversionInputSchema.safeParse({
      itemId: 'item',
      fromUnitId: 'kg',
      baseUnitId: 'gr',
      multiplier: 1000,
    })
    expect(result.success).toBe(true)
  })
})
