import { describe, expect, it } from 'vitest'
import {
  calcClosing,
  getTodayLocalDateString,
  roundQty,
} from './calc'

describe('calcClosing', () => {
  it('menghitung closing dengan benar untuk angka bulat', () => {
    const result = calcClosing({
      opening_qty: 10,
      incoming_1_qty: 5,
      incoming_2_qty: 2,
      sold_qty: 8,
      calibration_qty: 1,
      waste_qty: 0,
    })
    // 10 + 5 + 2 - 8 - 1 - 0 = 8
    expect(result).toBe(8)
  })

  it('menghitung closing dengan presisi desimal tanpa floating point drift (0.1 + 0.2)', () => {
    const result = calcClosing({
      opening_qty: 0.1,
      incoming_1_qty: 0.2,
      incoming_2_qty: 0,
      sold_qty: 0,
      calibration_qty: 0,
      waste_qty: 0,
    })
    // 0.1 + 0.2 dalam IEEE 754 biasa menghasilkan 0.30000000000000004
    expect(result).toBe(0.3)
  })

  it('menghitung pengurangan desimal 3 digit secara presisi', () => {
    const result = calcClosing({
      opening_qty: 1.555,
      incoming_1_qty: 0.222,
      incoming_2_qty: 0.111,
      sold_qty: 0.444,
      calibration_qty: 0.111,
      waste_qty: 0.055,
    })
    // 1.555 + 0.222 + 0.111 - 0.444 - 0.111 - 0.055 = 1.278
    expect(result).toBe(1.278)
  })

  it('mengembalikan angka negatif jika pemakaian melebihi stok yang ada', () => {
    const result = calcClosing({
      opening_qty: 2,
      incoming_1_qty: 0,
      incoming_2_qty: 0,
      sold_qty: 3,
      calibration_qty: 0,
      waste_qty: 0,
    })
    expect(result).toBe(-1)
  })

  it('menangani input 0 pada seluruh field', () => {
    const result = calcClosing({
      opening_qty: 0,
      incoming_1_qty: 0,
      incoming_2_qty: 0,
      sold_qty: 0,
      calibration_qty: 0,
      waste_qty: 0,
    })
    expect(result).toBe(0)
  })
})

describe('roundQty', () => {
  it('membulatkan ke 3 desimal', () => {
    expect(roundQty(0.1234)).toBe(0.123)
    expect(roundQty(0.1236)).toBe(0.124)
    expect(roundQty(10)).toBe(10)
  })
})

describe('getTodayLocalDateString', () => {
  it('mengembalikan format YYYY-MM-DD', () => {
    const dateStr = getTodayLocalDateString()
    expect(dateStr).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
