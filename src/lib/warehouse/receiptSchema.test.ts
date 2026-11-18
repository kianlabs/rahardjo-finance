import { describe, expect, it } from 'vitest'

import {
  parsePrice,
  parsePriceInput,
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

describe('harga satuan penerimaan', () => {
  const base = {
    vendorId: 'v1',
    receivedDate: '2026-11-17',
    lines: [{ itemId: 'i1', unitId: 'u1', quantity: 2 }],
  }
  function withPrice(unitPrice: unknown) {
    return receiptInputSchema.safeParse({ ...base, lines: [{ ...base.lines[0], unitPrice }] })
  }

  it('boleh dikosongkan', () => {
    expect(receiptInputSchema.safeParse(base).success).toBe(true)
    const blank = withPrice('')
    expect(blank.success).toBe(true)
    if (blank.success) expect(blank.data.lines[0].unitPrice).toBeUndefined()
  })

  it.each([
    [150, 150],
    ['150', 150],
    ['1500.5', 1500.5],
    ['1.500,5', 1500.5],
    ['1.500', 1500],
    ['0', 0],
  ])('menerima %s', (input, expected) => {
    const result = withPrice(input)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.lines[0].unitPrice).toBe(expected)
  })

  it.each([-1, '-5', 'abc', Number.NaN, Number.POSITIVE_INFINITY])('menolak %s', (input) => {
    expect(withPrice(input).success).toBe(false)
  })

  it('parsePriceInput mengembalikan undefined untuk kosong', () => {
    expect(parsePriceInput('  ')).toBeUndefined()
  })
})

describe('harga satuan wajib untuk admin', () => {
  const base = { vendorId: 'v1', receivedDate: '2026-11-17' }
  function run(unitPrice: unknown, requirePrice: boolean) {
    const line = { itemId: 'i1', unitId: 'u1', quantity: 2, unitPrice }
    return validateReceiptInput({ ...base, lines: [line] }, { requirePrice })
  }

  it('admin: kosong ditolak dengan pesan wajib diisi', () => {
    for (const blank of ['', '  ', undefined]) {
      const result = run(blank, true)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Harga satuan wajib diisi. Isi 0 hanya jika barang gratis.')
        expect(result.error.issues[0].path).toEqual(['lines', 0, 'unitPrice'])
      }
    }
  })

  it('admin: 0 dan 1.500,5 diterima', () => {
    expect(run('0', true).success).toBe(true)
    const result = run('1.500,5', true)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.lines[0].unitPrice).toBe(1500.5)
  })

  it('barista: kosong tetap diterima', () => {
    const result = run('', false)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.lines[0].unitPrice).toBeUndefined()
  })
})

describe('parsePriceInput ketat', () => {
  it.each([
    ['1500.5', 1500.5],
    ['1.500,5', 1500.5],
    ['1.500', 1500],
    ['1,5', 1.5],
    ['1.234.567', 1234567],
    ['1000000000', 1_000_000_000],
    ['0', 0],
  ])('menerima %s', (input, expected) => {
    expect(parsePriceInput(input)).toBe(expected)
  })

  it.each(['1.234,5.6', '1,2,3', '1.5.0', ',5', '5,', '1.50,5', 'abc', '-5'])('menolak malformed %s', (input) => {
    expect(parsePriceInput(input)).toBeNaN()
    expect(parsePrice(input).ok).toBe(false)
  })

  it('menolak di atas 1 miliar dengan pesan', () => {
    expect(parsePrice('1000000001')).toEqual({ ok: false, message: 'Harga terlalu besar.' })
    expect(parsePrice(2_000_000_000)).toEqual({ ok: false, message: 'Harga terlalu besar.' })
  })

  it('menolak lebih dari 2 desimal dengan pesan', () => {
    expect(parsePrice('1,234')).toEqual({ ok: false, message: 'Maksimal 2 angka desimal.' })
    expect(parsePrice('1500.123')).toEqual({ ok: false, message: 'Maksimal 2 angka desimal.' })
  })
})
