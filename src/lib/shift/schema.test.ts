import { describe, expect, it } from 'vitest'
import {
  qtySchema,
  shiftLineSchema,
  validateNotes,
  validateShiftLines,
  wasteReasonSchema,
  type ShiftLineInput,
} from './calc'

describe('qtySchema', () => {
  it('menerima angka valid hingga 3 desimal', () => {
    expect(qtySchema.safeParse(0).success).toBe(true)
    expect(qtySchema.safeParse(12.5).success).toBe(true)
    expect(qtySchema.safeParse(0.123).success).toBe(true)
  })

  it('menolak angka negatif', () => {
    const res = qtySchema.safeParse(-0.001)
    expect(res.success).toBe(false)
    if (!res.success) expect(res.error.issues[0]?.message).toBe('Kuantitas tidak boleh negatif')
  })

  it('menolak angka dengan lebih dari 3 desimal', () => {
    const res = qtySchema.safeParse(1.2345)
    expect(res.success).toBe(false)
    if (!res.success) expect(res.error.issues[0]?.message).toBe('Maksimal 3 angka di belakang koma (desimal)')
  })
})

describe('wasteReasonSchema', () => {
  it('menerima alasan hingga 200 karakter', () => {
    expect(wasteReasonSchema.safeParse('a'.repeat(200)).success).toBe(true)
  })

  it('menolak alasan lebih dari 200 karakter', () => {
    const res = wasteReasonSchema.safeParse('a'.repeat(201))
    expect(res.success).toBe(false)
    if (!res.success) expect(res.error.issues[0]?.message).toBe('Alasan rusak maksimal 200 karakter')
  })
})

describe('notesSchema & validateNotes', () => {
  it('menerima catatan kosong atau null', () => {
    expect(validateNotes(null).isValid).toBe(true)
    expect(validateNotes(undefined).isValid).toBe(true)
    expect(validateNotes('').isValid).toBe(true)
  })

  it('menerima teks sampai dengan 500 karakter', () => {
    expect(validateNotes('Catatan operasional.'.repeat(10)).isValid).toBe(true)
  })

  it('menolak catatan lebih dari 500 karakter', () => {
    const result = validateNotes('a'.repeat(501))
    expect(result.isValid).toBe(false)
    expect(result.error).toBe('Catatan maksimal 500 karakter')
  })
})

describe('shiftLineSchema', () => {
  const validUUID = 'a1b2c3d4-e5f6-4890-8bcd-ef1234567890'

  it('menerima baris valid dengan closing_qty yang tepat dan waste_reason saat rusak > 0', () => {
    const line = {
      item_id: validUUID,
      opening_qty: 1, incoming_1_qty: 0.5, incoming_2_qty: 0,
      sold_qty: 0.8, calibration_qty: 0.1, waste_qty: 0.1,
      waste_reason: 'Tumpah saat steaming', closing_qty: 0.5,
    }
    expect(shiftLineSchema.safeParse(line).success).toBe(true)
  })

  it('waste reason required when waste > 0', () => {
    const withoutReason = {
      item_id: validUUID,
      opening_qty: 1, incoming_1_qty: 0, incoming_2_qty: 0,
      sold_qty: 0, calibration_qty: 0, waste_qty: 0.5,
      waste_reason: '', closing_qty: 0.5,
    }
    const res = shiftLineSchema.safeParse(withoutReason)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues[0]?.message).toBe('Alasan rusak/kedaluwarsa wajib diisi jika ada barang rusak')
    }
    const resSpaces = shiftLineSchema.safeParse({ ...withoutReason, waste_reason: '   ' })
    expect(resSpaces.success).toBe(false)
  })

  it('waste reason not required when waste is 0', () => {
    const base = {
      item_id: validUUID,
      opening_qty: 2, incoming_1_qty: 0, incoming_2_qty: 0,
      sold_qty: 1, calibration_qty: 0, waste_qty: 0, closing_qty: 1,
    }
    expect(shiftLineSchema.safeParse({ ...base, waste_reason: null }).success).toBe(true)
    expect(shiftLineSchema.safeParse({ ...base, waste_reason: '' }).success).toBe(true)
  })

  it('waste reason max length 200 karakter ditolak saat lebih', () => {
    const lineTooLong = {
      item_id: validUUID,
      opening_qty: 1, incoming_1_qty: 0, incoming_2_qty: 0,
      sold_qty: 0, calibration_qty: 0, waste_qty: 0.2,
      waste_reason: 'x'.repeat(201), closing_qty: 0.8,
    }
    expect(shiftLineSchema.safeParse(lineTooLong).success).toBe(false)
  })

  it('menolak baris jika closing_qty tidak sesuai rumus', () => {
    const line = {
      item_id: validUUID,
      opening_qty: 1, incoming_1_qty: 0, incoming_2_qty: 0,
      sold_qty: 0.5, calibration_qty: 0, waste_qty: 0, closing_qty: 0.8,
    }
    const res = shiftLineSchema.safeParse(line)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues[0]?.message).toBe('Stok akhir harus sesuai dengan hasil kalkulasi rumus')
    }
  })

  it('menolak baris jika closing_qty negatif', () => {
    const line = {
      item_id: validUUID,
      opening_qty: 1, incoming_1_qty: 0, incoming_2_qty: 0,
      sold_qty: 2, calibration_qty: 0, waste_qty: 0, closing_qty: -1,
    }
    const res = shiftLineSchema.safeParse(line)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues[0]?.message).toBe('Stok akhir tidak boleh negatif (pemakaian melebihi stok yang tersedia)')
    }
  })
})

describe('validateShiftLines', () => {
  const item1 = '11111111-1111-4111-8111-111111111111'
  const item2 = '22222222-2222-4222-8222-222222222222'

  it('mengembalikan error jika daftar baris kosong', () => {
    const res = validateShiftLines([])
    expect(res.isValid).toBe(false)
    expect(res.generalError).toBe('Tidak ada item dalam laporan shift')
  })

  it('memvalidasi semua baris dan mengembalikan per-row errors', () => {
    const lines: ShiftLineInput[] = [
      {
        item_id: item1, opening_qty: 5, incoming_1_qty: 0, incoming_2_qty: 0,
        sold_qty: 2, calibration_qty: 0, waste_qty: 0, closing_qty: 3,
      },
      {
        item_id: item2, opening_qty: 1, incoming_1_qty: 0, incoming_2_qty: 0,
        sold_qty: 3, calibration_qty: 0, waste_qty: 0, closing_qty: -2,
      },
    ]
    const res = validateShiftLines(lines)
    expect(res.isValid).toBe(false)
    expect(res.errorsByItem[item1]).toBeUndefined()
    expect(res.errorsByItem[item2]).toBe('Stok akhir tidak boleh negatif (pemakaian melebihi stok yang tersedia)')
  })
})
