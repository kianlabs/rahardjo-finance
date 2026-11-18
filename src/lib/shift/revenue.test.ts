import { describe, expect, it } from 'vitest'
import { parseRevenueInput, revenueSchema } from './revenue'

describe('revenueSchema', () => {
  it('menerima angka valid dengan maksimal 2 desimal', () => {
    expect(revenueSchema.safeParse(0).success).toBe(true)
    expect(revenueSchema.safeParse(1250000).success).toBe(true)
    expect(revenueSchema.safeParse(1250000.5).success).toBe(true)
    expect(revenueSchema.safeParse(1250000.55).success).toBe(true)
  })

  it('menolak angka negatif', () => {
    const res = revenueSchema.safeParse(-1)
    expect(res.success).toBe(false)
  })

  it('menolak angka dengan lebih dari 2 desimal', () => {
    const res = revenueSchema.safeParse(10.555)
    expect(res.success).toBe(false)
  })

  it('menolak angka di atas 999999999999.99', () => {
    const res = revenueSchema.safeParse(1000000000000)
    expect(res.success).toBe(false)
  })
})

describe('parseRevenueInput', () => {
  it('"1.250.000" gives 1250000', () => {
    const res = parseRevenueInput('1.250.000')
    expect(res.isValid).toBe(true)
    expect(res.value).toBe(1250000)
  })

  it('"1250000,5" gives 1250000.5', () => {
    const res = parseRevenueInput('1250000,5')
    expect(res.isValid).toBe(true)
    expect(res.value).toBe(1250000.5)
  })

  it('"10,555" rejected', () => {
    const res = parseRevenueInput('10,555')
    expect(res.isValid).toBe(false)
    expect(res.error).toBe('Maksimal 2 angka desimal')
  })

  it('"-1" rejected', () => {
    const res = parseRevenueInput('-1')
    expect(res.isValid).toBe(false)
    expect(res.error).toBe('Omzet tidak boleh negatif')
  })

  it('"" rejected', () => {
    const res = parseRevenueInput('')
    expect(res.isValid).toBe(false)
    expect(res.error).toBe('Nominal omzet tidak boleh kosong')
  })

  it('menerima string angka murni tanpa pemisah ("1250000")', () => {
    const res = parseRevenueInput('1250000')
    expect(res.isValid).toBe(true)
    expect(res.value).toBe(1250000)
  })

  it('menerima kombinasi titik ribuan dan koma desimal ("1.250.000,50")', () => {
    const res = parseRevenueInput('1.250.000,50')
    expect(res.isValid).toBe(true)
    expect(res.value).toBe(1250000.5)
  })

  it('menerima 0', () => {
    const res = parseRevenueInput('0')
    expect(res.isValid).toBe(true)
    expect(res.value).toBe(0)
  })

  it('menolak teks non-angka atau huruf ("abc")', () => {
    const res = parseRevenueInput('abc')
    expect(res.isValid).toBe(false)
  })

  it('menolak nilai yang melebihi batas maksimal', () => {
    const res = parseRevenueInput('1.000.000.000.000')
    expect(res.isValid).toBe(false)
  })

  it('menolak titik sebagai desimal ("1250000.50") agar tidak terbaca 100x', () => {
    expect(parseRevenueInput('1250000.50').isValid).toBe(false)
    expect(parseRevenueInput('1.5').isValid).toBe(false)
  })

  it('menolak pengelompokan ribuan yang salah ("1.25.000", "12.50", "1.250.00")', () => {
    expect(parseRevenueInput('1.25.000').isValid).toBe(false)
    expect(parseRevenueInput('12.50').isValid).toBe(false)
    expect(parseRevenueInput('1.250.00').isValid).toBe(false)
  })

  it('menerima "12.500" sebagai dua belas ribu lima ratus', () => {
    expect(parseRevenueInput('12.500').value).toBe(12500)
  })
})
