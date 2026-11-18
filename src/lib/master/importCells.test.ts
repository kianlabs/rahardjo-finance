import { describe, expect, it } from 'vitest'
import { cellToText, nameKey, normalizeKey, parseNumberCell } from './importCells'

describe('cellToText', () => {
  it('should trim text and turn empty cells into undefined', () => {
    expect(cellToText('  Kopi  ')).toBe('Kopi')
    expect(cellToText('   ')).toBeUndefined()
    expect(cellToText(null)).toBeUndefined()
    expect(cellToText(undefined)).toBeUndefined()
  })

  it('should strip control characters and flatten line breaks', () => {
    expect(cellToText('a\u0000b\u0007c')).toBe('abc')
    expect(cellToText('a\r\nb\tc')).toBe('a b c')
    expect(cellToText('\u200Bkopi\uFEFF')).toBe('kopi')
  })

  it('should convert numbers, booleans and dates to text', () => {
    expect(cellToText(12.5)).toBe('12.5')
    expect(cellToText(Number.NaN)).toBeUndefined()
    expect(cellToText(true)).toBe('TRUE')
    expect(cellToText(new Date(Date.UTC(2026, 10, 18)))).toBe('2026-11-18')
    expect(cellToText({})).toBeUndefined()
  })
})

describe('normalizeKey and nameKey', () => {
  it('should ignore case, spacing, underscores and hyphens in headers', () => {
    expect(normalizeKey('  Batas_Pemakaian  Per-Bulan ')).toBe('batas pemakaian per bulan')
  })

  it('should compare names case-insensitively', () => {
    expect(nameKey('  Biji   KOPI ')).toBe('biji kopi')
  })
})

describe('parseNumberCell', () => {
  it.each([
    ['1.500,5', 1500.5],
    ['1500.5', 1500.5],
    ['1.500', 1500],
    ['12.500.000', 12500000],
    ['1,500.50', 1500.5],
    ['1,5', 1.5],
    ['0.500', 0.5],
    ['12.5', 12.5],
    ['.5', 0.5],
    ['Rp 25.000', 25000],
    ['Rp. 1.500,50', 1500.5],
    ['-3,5', -3.5],
    ['  42  ', 42],
  ])('should parse %s as %d', (input, expected) => {
    expect(parseNumberCell(input)).toEqual({ ok: true, value: expected })
  })

  it('should pass real numbers through and treat empty cells as undefined', () => {
    expect(parseNumberCell(7.25)).toEqual({ ok: true, value: 7.25 })
    expect(parseNumberCell('')).toEqual({ ok: true, value: undefined })
    expect(parseNumberCell(null)).toEqual({ ok: true, value: undefined })
  })

  it.each(['abc', '12abc', '1e5', '--1', '1..', '=1+1', Number.NaN, Infinity, '999999999999999'])(
    'should reject %s',
    (input) => {
      expect(parseNumberCell(input)).toEqual({ ok: false })
    },
  )
})
