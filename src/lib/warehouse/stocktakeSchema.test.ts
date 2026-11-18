import { describe, expect, it } from 'vitest'

import { stocktakeInputSchema, validateStocktakeInput } from './stocktakeSchema'

describe('stocktakeInputSchema', () => {
  const validLine = {
    itemId: 'item-kopi',
    systemQty: '10',
    countedQty: 8,
  }

  const validInput = {
    locationId: 'loc-gudang',
    countedOn: '2026-11-17',
    reason: 'Hitung fisik bersama',
    lines: [validLine],
  }

  it('menerima hitungan yang valid termasuk hasil nol', () => {
    const result = validateStocktakeInput({
      ...validInput,
      lines: [{ itemId: 'item-kopi', systemQty: '0.5', countedQty: 0 }],
    })
    expect(result.success).toBe(true)
  })

  it('memotong spasi alasan', () => {
    const result = stocktakeInputSchema.safeParse({ ...validInput, reason: '  Selisih timbangan  ' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.reason).toBe('Selisih timbangan')
    }
  })

  it('menerima lebih dari satu baris dan desimal hingga 3 angka', () => {
    const result = stocktakeInputSchema.safeParse({
      ...validInput,
      lines: [
        { itemId: 'item-a', systemQty: '1.25', countedQty: 1.5 },
        { itemId: 'item-b', systemQty: '0', countedQty: 1.125 },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('menolak alasan kosong', () => {
    const result = stocktakeInputSchema.safeParse({ ...validInput, reason: '   ' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Alasan stok opname wajib diisi')
    }
  })

  it('menolak lokasi kosong', () => {
    const result = stocktakeInputSchema.safeParse({ ...validInput, locationId: '' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Pilih lokasi terlebih dahulu')
    }
  })

  it('menolak tanggal yang bukan YYYY-MM-DD', () => {
    const result = stocktakeInputSchema.safeParse({ ...validInput, countedOn: '17/11/2026' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Tanggal hitung tidak valid')
    }
  })

  it('menolak stok opname tanpa baris', () => {
    const result = stocktakeInputSchema.safeParse({ ...validInput, lines: [] })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Stok opname harus memiliki minimal satu baris hitungan')
    }
  })

  it('menolak hasil hitung negatif', () => {
    const result = stocktakeInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, countedQty: -1 }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Hasil hitung tidak boleh negatif')
    }
  })

  it('menolak stok sistem negatif atau bukan angka', () => {
    const negative = stocktakeInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, systemQty: '-1' }],
    })
    expect(negative.success).toBe(false)
    if (!negative.success) {
      expect(negative.error.issues[0].message).toBe('Stok sistem tidak valid')
    }
  })

  it('menolak item ganda', () => {
    const result = stocktakeInputSchema.safeParse({
      ...validInput,
      lines: [validLine, { ...validLine, countedQty: 9 }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message === 'Item tidak boleh dihitung dua kali dalam satu stok opname')).toBe(
        true
      )
    }
  })

  it('menolak lebih dari 3 angka di belakang koma', () => {
    const result = stocktakeInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, countedQty: 1.2345 }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Maksimal 3 angka di belakang koma')
    }
  })
})
