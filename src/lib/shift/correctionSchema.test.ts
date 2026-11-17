import { describe, expect, it } from 'vitest'
import { correctionSchema, validateCorrection } from './correctionSchema'
import type { ShiftLineInput } from './calc'

const reportId = 'a1b2c3d4-e5f6-4890-8bcd-ef1234567890'
const itemId = 'b1b2c3d4-e5f6-4890-8bcd-ef1234567890'

function line(overrides: Partial<ShiftLineInput> = {}): ShiftLineInput {
  const base: ShiftLineInput = {
    item_id: itemId,
    opening_qty: 10,
    incoming_1_qty: 0,
    incoming_2_qty: 0,
    sold_qty: 2,
    calibration_qty: 1,
    waste_qty: 0.5,
    waste_reason: 'Tumpah',
    closing_qty: 6.5,
  }
  return { ...base, ...overrides }
}

describe('correctionSchema', () => {
  it('menerima koreksi dengan alasan dan stok akhir sesuai rumus', () => {
    const res = correctionSchema.safeParse({
      reportId,
      reason: '  Salah hitung terjual  ',
      notes: 'Catatan diperbaiki',
      lines: [line()],
    })
    expect(res.success).toBe(true)
    if (res.success) expect(res.data.reason).toBe('Salah hitung terjual')
  })

  it('menolak alasan kosong', () => {
    const res = validateCorrection({ reportId, reason: '   ', notes: null, lines: [line()] })
    expect(res.isValid).toBe(false)
    expect(res.error).toBe('Alasan koreksi wajib diisi')
  })

  it('menolak alasan lebih dari 500 karakter', () => {
    const res = validateCorrection({ reportId, reason: 'a'.repeat(501), notes: null, lines: [line()] })
    expect(res.isValid).toBe(false)
    expect(res.error).toBe('Alasan koreksi maksimal 500 karakter')
  })

  it('menolak kuantitas negatif', () => {
    const res = validateCorrection({
      reportId,
      reason: 'Koreksi',
      notes: null,
      lines: [line({ sold_qty: -1, closing_qty: 9.5 })],
    })
    expect(res.isValid).toBe(false)
    expect(res.errorsByItem[itemId]).toBe('Kuantitas tidak boleh negatif')
  })

  it('menolak stok akhir yang tidak mengikuti rumus', () => {
    const res = validateCorrection({
      reportId,
      reason: 'Koreksi',
      notes: null,
      lines: [line({ closing_qty: 1 })],
    })
    expect(res.isValid).toBe(false)
    expect(res.errorsByItem[itemId]).toBe('Stok akhir harus sesuai dengan hasil kalkulasi rumus')
  })

  it('menolak stok akhir negatif', () => {
    const res = validateCorrection({
      reportId,
      reason: 'Koreksi',
      notes: null,
      lines: [line({ sold_qty: 20, closing_qty: -11.5 })],
    })
    expect(res.isValid).toBe(false)
    expect(res.errorsByItem[itemId]).toBe('Stok akhir tidak boleh negatif (pemakaian melebihi stok yang tersedia)')
  })

  it('menolak barang rusak tanpa alasan', () => {
    const res = validateCorrection({
      reportId,
      reason: 'Koreksi',
      notes: null,
      lines: [line({ waste_reason: '  ' })],
    })
    expect(res.isValid).toBe(false)
    expect(res.errorsByItem[itemId]).toBe('Alasan rusak/kedaluwarsa wajib diisi jika ada barang rusak')
  })

  it('menolak catatan lebih dari 500 karakter', () => {
    const res = validateCorrection({ reportId, reason: 'Koreksi', notes: 'a'.repeat(501), lines: [line()] })
    expect(res.isValid).toBe(false)
    expect(res.error).toBe('Catatan maksimal 500 karakter')
  })
})
