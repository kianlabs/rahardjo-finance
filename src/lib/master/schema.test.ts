import { describe, expect, it } from 'vitest'

import {
  categoryInputSchema,
  conversionInputSchema,
  itemBasicInputSchema,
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

describe('master data input barista (tanpa kolom keuangan)', () => {
  it('menerima item barista tanpa harga acuan dan batas pemakaian', () => {
    const result = itemBasicInputSchema.safeParse({
      code: 'BIJI01',
      name: 'Biji Espresso',
      categoryId: 'cat',
      baseUnitId: 'gr',
      minStockAlert: 0,
    })
    expect(result.success).toBe(true)
  })

  it('membuang harga acuan dan batas pemakaian bila ikut dikirim', () => {
    const result = itemBasicInputSchema.safeParse({
      code: 'BIJI01',
      name: 'Biji Espresso',
      categoryId: 'cat',
      baseUnitId: 'gr',
      minStockAlert: 0,
      defaultUnitCost: 99999,
      monthlyUsageLimit: 5000,
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect('defaultUnitCost' in result.data).toBe(false)
      expect('monthlyUsageLimit' in result.data).toBe(false)
    }
  })

  it('menolak item barista tanpa kategori', () => {
    const result = itemBasicInputSchema.safeParse({
      code: 'BIJI01',
      name: 'Biji Espresso',
      categoryId: '',
      baseUnitId: 'gr',
      minStockAlert: 0,
    })
    expect(result.success).toBe(false)
  })

  it('menolak stok minimum negatif pada item barista', () => {
    const result = itemBasicInputSchema.safeParse({
      code: 'BIJI01',
      name: 'Biji Espresso',
      categoryId: 'cat',
      baseUnitId: 'gr',
      minStockAlert: -1,
    })
    expect(result.success).toBe(false)
  })
})
