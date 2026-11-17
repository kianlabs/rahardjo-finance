import { describe, expect, it } from 'vitest'

import {
  receiptInputSchema,
  resolveConversionFactor,
  validateReceiptInput,
} from './receiptSchema'

describe('receiptInputSchema', () => {
  const validLine = {
    itemId: 'item-tepung',
    unitId: 'unit-kg',
    quantity: 2.5,
  }

  const validInput = {
    vendorId: 'vendor-sumber-rasa',
    receivedDate: '2026-11-17',
    invoiceNumber: 'INV-17',
    notes: 'Datang pagi',
    lines: [validLine],
  }

  it('menerima input penerimaan yang valid', () => {
    const result = validateReceiptInput(validInput)
    expect(result.success).toBe(true)
  })

  it('menerima faktur dan catatan kosong', () => {
    const result = receiptInputSchema.safeParse({
      vendorId: validInput.vendorId,
      receivedDate: validInput.receivedDate,
      invoiceNumber: '',
      notes: '',
      lines: [validLine],
    })
    expect(result.success).toBe(true)

    const omitted = receiptInputSchema.safeParse({
      vendorId: validInput.vendorId,
      receivedDate: validInput.receivedDate,
      lines: [{ itemId: validLine.itemId, unitId: validLine.unitId, quantity: 1 }],
    })
    expect(omitted.success).toBe(true)
  })

  it('menerima lebih dari satu baris dan desimal hingga 3 angka', () => {
    const result = receiptInputSchema.safeParse({
      ...validInput,
      lines: [
        { itemId: 'item-a', unitId: 'unit-a', quantity: 0.5 },
        { itemId: 'item-b', unitId: 'unit-b', quantity: 1.125 },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('menolak vendor kosong', () => {
    const result = receiptInputSchema.safeParse({ ...validInput, vendorId: '' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Pilih vendor terlebih dahulu')
    }
  })

  it('menolak tanggal yang bukan YYYY-MM-DD', () => {
    const result = receiptInputSchema.safeParse({ ...validInput, receivedDate: '17/11/2026' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Tanggal penerimaan tidak valid')
    }
  })

  it('menolak penerimaan tanpa baris', () => {
    const result = receiptInputSchema.safeParse({ ...validInput, lines: [] })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        'Penerimaan barang harus memiliki minimal satu rincian item'
      )
    }
  })

  it('menolak item atau satuan kosong', () => {
    const missingItem = receiptInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, itemId: '' }],
    })
    expect(missingItem.success).toBe(false)
    if (!missingItem.success) {
      expect(missingItem.error.issues[0].message).toBe('Pilih item terlebih dahulu')
    }

    const missingUnit = receiptInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, unitId: '' }],
    })
    expect(missingUnit.success).toBe(false)
    if (!missingUnit.success) {
      expect(missingUnit.error.issues[0].message).toBe('Pilih satuan terlebih dahulu')
    }
  })

  it('menolak jumlah 0, negatif, atau lebih dari 3 desimal', () => {
    const zero = receiptInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, quantity: 0 }],
    })
    expect(zero.success).toBe(false)

    const negative = receiptInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, quantity: -1 }],
    })
    expect(negative.success).toBe(false)

    const tooFine = receiptInputSchema.safeParse({
      ...validInput,
      lines: [{ ...validLine, quantity: 1.1234 }],
    })
    expect(tooFine.success).toBe(false)
    if (!tooFine.success) {
      expect(tooFine.error.issues[0].message).toBe('Maksimal 3 angka di belakang koma')
    }
  })

  it('menolak catatan yang melebihi 200 karakter', () => {
    const result = receiptInputSchema.safeParse({
      ...validInput,
      notes: 'a'.repeat(201),
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Catatan maksimal 200 karakter')
    }
  })
})

describe('resolveConversionFactor', () => {
  it('memakai faktor 1 untuk satuan dasar', () => {
    const result = resolveConversionFactor('unit-kg', 'unit-kg', [])
    expect(result).toEqual({ conversionFactor: 1 })
  })

  it('memakai multiplier master untuk satuan beli', () => {
    const result = resolveConversionFactor('unit-gram', 'unit-kg', [
      { fromUnitId: 'unit-kg', multiplier: 1000 },
    ])
    expect(result).toEqual({ conversionFactor: 1000 })
  })

  it('menolak satuan yang tidak ada di master konversi', () => {
    const result = resolveConversionFactor('unit-gram', 'unit-sak', [])
    expect(result).toEqual({
      error: 'Konversi satuan dari unit yang dipilih ke satuan dasar item tidak ditemukan di master data.',
    })
  })

  it('menolak item yang tidak ditemukan', () => {
    const result = resolveConversionFactor(null, 'unit-kg', [])
    expect(result).toEqual({ error: 'Item tidak ditemukan.' })
  })
})
