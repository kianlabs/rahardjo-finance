import { describe, expect, it } from 'vitest'

import { transferInputSchema, validateTransferInput } from './transferSchema'

describe('transferInputSchema', () => {
  const validItemId = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d'

  it('menerima input transfer yang valid', () => {
    const input = {
      itemId: validItemId,
      quantity: 5,
      notes: 'Transfer reguler pagi hari',
    }
    const result = validateTransferInput(input)
    expect(result.success).toBe(true)
  })

  it('menerima jumlah desimal hingga 3 angka di belakang koma', () => {
    const inputs = [
      { itemId: validItemId, quantity: 0.1 },
      { itemId: validItemId, quantity: 0.25 },
      { itemId: validItemId, quantity: 1.125 },
    ]

    for (const input of inputs) {
      const result = transferInputSchema.safeParse(input)
      expect(result.success).toBe(true)
    }
  })

  it('menolak jumlah dengan lebih dari 3 desimal', () => {
    const input = {
      itemId: validItemId,
      quantity: 1.1234,
    }
    const result = transferInputSchema.safeParse(input)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Maksimal 3 angka di belakang koma')
    }
  })

  it('menolak jumlah 0 atau angka negatif', () => {
    const zeroRes = transferInputSchema.safeParse({ itemId: validItemId, quantity: 0 })
    expect(zeroRes.success).toBe(false)

    const negRes = transferInputSchema.safeParse({ itemId: validItemId, quantity: -2.5 })
    expect(negRes.success).toBe(false)
  })

  it('menolak input jika item id kosong', () => {
    const result = transferInputSchema.safeParse({ itemId: '', quantity: 1 })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Pilih item terlebih dahulu')
    }
  })

  it('menerima catatan kosong atau tanpa catatan', () => {
    const noNotes = transferInputSchema.safeParse({ itemId: validItemId, quantity: 2 })
    expect(noNotes.success).toBe(true)

    const emptyNotes = transferInputSchema.safeParse({ itemId: validItemId, quantity: 2, notes: '' })
    expect(emptyNotes.success).toBe(true)
  })

  it('menolak catatan yang melebihi 200 karakter', () => {
    const longNotes = 'a'.repeat(201)
    const result = transferInputSchema.safeParse({
      itemId: validItemId,
      quantity: 1,
      notes: longNotes,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Catatan maksimal 200 karakter')
    }
  })
})
