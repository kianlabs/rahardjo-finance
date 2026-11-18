import { describe, expect, it } from 'vitest'
import { buildSheetData, buildSheets, columnWidths, numberFormat, sanitizeSheetName, toSheetNames } from './xlsx'

describe('sanitizeSheetName', () => {
  it('should remove characters Excel forbids', () => {
    expect(sanitizeSheetName('Laba/Rugi: [Nov]*?\\')).toBe('Laba Rugi Nov')
  })

  it('should cut names to 31 characters', () => {
    expect(sanitizeSheetName('a'.repeat(40))).toHaveLength(31)
  })

  it('should drop leading and trailing apostrophes', () => {
    expect(sanitizeSheetName("'Rekap'")).toBe('Rekap')
  })

  it('should fall back when nothing is left', () => {
    expect(sanitizeSheetName('[]:*?')).toBe('Sheet')
    expect(sanitizeSheetName('   ', 'Data')).toBe('Data')
  })
})

describe('toSheetNames', () => {
  it('should make names unique ignoring case and keep them within 31 characters', () => {
    const long = 'x'.repeat(31)
    const names = toSheetNames(['Rekap', 'rekap', long, long])
    expect(names[0]).toBe('Rekap')
    expect(names[1]).toBe('rekap (2)')
    expect(names[2]).toBe(long)
    expect(names[3]).toHaveLength(31)
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(4)
  })
})

describe('numberFormat', () => {
  it('should pick the decimals a number needs', () => {
    expect(numberFormat(1500)).toBe('#,##0')
    expect(numberFormat(3.5)).toBe('#,##0.0')
    expect(numberFormat(0.125)).toBe('#,##0.000')
    expect(numberFormat(0.123456)).toBe('#,##0.0000')
  })
})

describe('buildSheetData', () => {
  const table = {
    name: 'T',
    headers: ['Nama', 'Jumlah'],
    rows: [['=SUM(A1)', 12.5], [null, Number.NaN]] as (string | number | null)[][],
  }

  it('should write a bold header, text strings and right-aligned numbers', () => {
    const [header, first] = buildSheetData(table)
    expect(header[0]).toMatchObject({ value: 'Nama', fontWeight: 'bold' })
    expect(first[0]).toMatchObject({ value: '=SUM(A1)', type: String })
    expect(first[1]).toMatchObject({ value: 12.5, type: Number, align: 'right' })
  })

  it('should never produce a formula cell and should blank empty or non-finite values', () => {
    const rows = buildSheetData(table).slice(1).flat()
    expect(rows.some((cell) => (cell as { type?: unknown } | null)?.type === 'Formula')).toBe(false)
    expect(buildSheetData(table)[2]).toEqual([null, null])
  })
})

describe('columnWidths and buildSheets', () => {
  it('should size columns from content within limits', () => {
    const widths = columnWidths({ name: 'T', headers: ['A', 'B'], rows: [['x'.repeat(200), null]] })
    expect(widths[0].width).toBe(60)
    expect(widths[1].width).toBe(8)
  })

  it('should create one sheet per table with sanitised names and a frozen header', () => {
    const sheets = buildSheets([
      { name: 'Ringkasan/1', headers: ['a'], rows: [] },
      { name: 'Rincian', headers: ['b'], rows: [] },
    ])
    expect(sheets.map((s) => s.sheet)).toEqual(['Ringkasan 1', 'Rincian'])
    expect(sheets[0].stickyRowsCount).toBe(1)
  })
})
