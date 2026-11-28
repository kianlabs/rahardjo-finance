import { describe, expect, it } from 'vitest'
import writeXlsxFile from 'write-excel-file/browser'
import readXlsxFile from 'read-excel-file/browser'
import { isExampleRow } from '@/lib/excel/parseUtils'
import { buildSheets } from '@/lib/export/xlsx'
import { buildImportPlan } from './import'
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
    expect(tables[0].headers).toEqual(['No', 'Aturan'])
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
  })

  it('should provide 2-column grouped numbered instructions with required/optional columns and number format', () => {
    const petunjuk = buildTemplateTables(['gr', 'ml'])[0]
    expect(petunjuk.rows.every((row) => row.length === 2)).toBe(true)

    const numbered = petunjuk.rows.filter((row) => typeof row[0] === 'number').map((row) => row[0])
    expect(numbered).toEqual(Array.from({ length: numbered.length }, (_, i) => i + 1))

    const text = petunjuk.rows.map((row) => String(row[1] ?? '')).join('\n')
    expect(text).toContain('CARA PAKAI')
    expect(text).toContain('ATURAN PER SHEET')
    expect(text).toContain('FORMAT ANGKA')
    expect(text).toContain('BATAS')
    expect(text).toContain('Kategori — Wajib: Nama')
    expect(text).toContain('Vendor — Wajib: Nama')
    expect(text).toContain('Item — Wajib: Kode, Nama, Kategori, Satuan')
    expect(text).toContain('gr, ml')
    expect(text).toContain('150000')
    expect(text).toContain('1.500,5')
    expect(text).toContain('[CONTOH]')
  })

  it('should include realistic, consistent [CONTOH] example rows recognized by isExampleRow', () => {
    const [, kategori, vendor, item] = buildTemplateTables(['gr', 'ml'])

    expect(kategori.rows).toEqual([['[CONTOH] Bahan Baku']])
    expect(vendor.rows[0][0]).toBe('[CONTOH] Roastery Nusantara')
    expect(vendor.rows[0]).toHaveLength(4)
    expect(item.rows).toEqual([['ESP01', '[CONTOH] Espresso Blend', 'Bahan Baku', 'gr', 500, 185000, 20000]])

    for (const sheet of [kategori, vendor, item]) {
      expect(isExampleRow(sheet.rows[0])).toBe(true)
    }
  })

  it('should generate a valid .xlsx workbook whose readback preserves sheets, headers, [CONTOH] rows and skips them on import', async () => {
    const tables = buildTemplateTables(['gr', 'ml', 'pcs'])
    const blob = await writeXlsxFile(buildSheets(tables)).toBlob()
    const sheets = await readXlsxFile(blob)

    expect(sheets.map((s) => s.sheet)).toEqual(['Petunjuk', 'Kategori', 'Vendor', 'Item'])
    expect(sheets[0].data[0]).toEqual(['No', 'Aturan'])
    expect(sheets[0].data[1]).toEqual([null, 'CARA PAKAI'])
    expect(sheets[0].data.some((row) => row[0] === 1 && String(row[1]).includes('[CONTOH]'))).toBe(true)
    expect(sheets[1].data).toEqual([['Nama'], ['[CONTOH] Bahan Baku']])
    expect(sheets[2].data).toEqual([
      ['Nama', 'Kontak', 'Telepon', 'Alamat'],
      ['[CONTOH] Roastery Nusantara', 'Budi Santoso', '081234567890', 'Jl. Kemang Raya No. 12, Jakarta Selatan'],
    ])
    expect(sheets[3].data).toEqual([
      ['Kode', 'Nama', 'Kategori', 'Satuan', 'Stok minimum', 'Harga acuan', 'Batas pemakaian per bulan'],
      ['ESP01', '[CONTOH] Espresso Blend', 'Bahan Baku', 'gr', 500, 185000, 20000],
    ])

    const plan = buildImportPlan(pickWorkbook(sheets), {
      categories: [{ id: 'c1', name: 'Bahan Baku' }],
      units: [{ id: 'u1', name: 'Gram', symbol: 'gr' }],
      vendors: [{ name: 'Roastery Nusantara' }],
      items: [{ code: 'ESP01' }],
    })
    expect(plan.categories.rows).toEqual([])
    expect(plan.categories.errorCount).toBe(0)
    expect(plan.vendors.rows).toEqual([])
    expect(plan.vendors.errorCount).toBe(0)
    expect(plan.items.rows).toEqual([])
    expect(plan.items.errorCount).toBe(0)
  })
})
