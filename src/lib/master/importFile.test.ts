import { describe, expect, it } from 'vitest'
import { parseCsv } from './importCsv'
import { pickWorkbook, validateImportFile } from './importFile'
import { buildTemplateTables } from './importTemplate'

describe('validateImportFile', () => {
  it('should accept .xlsx and .csv within the size limit, ignoring extension case', () => {
    expect(validateImportFile({ name: 'data.xlsx', size: 1000 })).toBeNull()
    expect(validateImportFile({ name: 'DATA.CSV', size: 2 * 1024 * 1024 })).toBeNull()
  })

  it('should reject other extensions with a clear message', () => {
    expect(validateImportFile({ name: 'data.xls', size: 10 })).toContain('.xls')
    expect(validateImportFile({ name: 'data.exe', size: 10 })).toBe('Format file harus .xlsx atau .csv.')
    expect(validateImportFile({ name: 'data', size: 10 })).toBe('Format file harus .xlsx atau .csv.')
  })

  it('should reject empty and oversized files', () => {
    expect(validateImportFile({ name: 'a.csv', size: 0 })).toBe('File kosong.')
    expect(validateImportFile({ name: 'a.csv', size: 2 * 1024 * 1024 + 1 })).toBe('Ukuran file maksimal 2 MB.')
  })
})

describe('pickWorkbook', () => {
  it('should map sheets by name ignoring case and spacing, and drop the rest', () => {
    const workbook = pickWorkbook([
      { sheet: 'Petunjuk', data: [['x']] },
      { sheet: ' kategori ', data: [['Nama']] },
      { sheet: 'VENDOR', data: [['Nama']] },
      { sheet: 'Item', data: [['Kode']] },
      { sheet: 'Item', data: [['Kedua']] },
      { sheet: 'Lain', data: [['y']] },
    ])
    expect(Object.keys(workbook).sort()).toEqual(['item', 'kategori', 'vendor'])
    expect(workbook.item).toEqual([['Kode']])
  })
})

describe('parseCsv', () => {
  it('should parse quoted fields, doubled quotes, embedded newlines and CRLF', () => {
    const rows = parseCsv('\uFEFFa,b\r\n"x, y","He said ""hi"""\r\n"l1\nl2",z')
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'He said "hi"'],
      ['l1\nl2', 'z'],
    ])
  })

  it('should detect the semicolon delimiter used by Indonesian Excel', () => {
    expect(parseCsv('Kode;Nama\nA1;Kopi, hitam')).toEqual([
      ['Kode', 'Nama'],
      ['A1', 'Kopi, hitam'],
    ])
  })

  it('should keep empty trailing cells and return nothing for empty input', () => {
    expect(parseCsv('a,b,\n1,,')).toEqual([
      ['a', 'b', ''],
      ['1', '', ''],
    ])
    expect(parseCsv('')).toEqual([])
  })
})

describe('buildTemplateTables', () => {
  it('should provide Petunjuk, Kategori, Vendor and Item sheets with the exact column names', () => {
    const tables = buildTemplateTables(['gr', 'ml'])
    expect(tables.map((t) => t.name)).toEqual(['Petunjuk', 'Kategori', 'Vendor', 'Item'])
    expect(tables[1].headers).toEqual(['Nama'])
    expect(tables[2].headers).toEqual(['Nama', 'Kontak', 'Telepon', 'Alamat'])
    expect(tables[3].headers).toEqual([
      'Kode',
      'Nama',
      'Kategori',
      'Satuan',
      'Stok minimum',
      'Harga acuan',
      'Batas pemakaian per bulan',
    ])
    expect(tables.slice(1).every((t) => t.rows.length === 1)).toBe(true)
    expect(JSON.stringify(tables[0].rows)).toContain('gr, ml')
  })
})
