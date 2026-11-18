import { describe, expect, it } from 'vitest'
import { buildImportPlan, type ImportCatalog, type RawTable } from './import'

const catalog: ImportCatalog = {
  categories: [
    { id: 'cat-kopi', name: 'Biji Kopi' },
    { id: 'cat-dairy', name: 'Dairy' },
  ],
  units: [
    { id: 'u-gr', name: 'Gram', symbol: 'gr' },
    { id: 'u-ml', name: 'Mililiter', symbol: 'ml' },
  ],
  vendors: [{ name: 'CV Kopi Nusantara' }],
  items: [{ code: 'ESP01' }, { code: 'MLK01' }],
}

const ITEM_HEADER = ['Kode', 'Nama', 'Kategori', 'Satuan', 'Stok minimum', 'Harga acuan', 'Batas pemakaian per bulan']

function itemPlan(rows: unknown[][], header: unknown[] = ITEM_HEADER) {
  return buildImportPlan({ item: [header, ...rows] }, catalog).items
}

describe('buildImportPlan: items', () => {
  it('should accept valid rows and resolve category and unit ids', () => {
    const sheet = itemPlan([['srp01', 'Sirup Vanila', 'dairy', 'ML', 100, 25000, 5000]])
    expect(sheet.canImport).toBe(true)
    expect(sheet.rows[0]).toMatchObject({ rowNumber: 2, status: 'ok', messages: [] })
    expect(sheet.rows[0].data).toEqual({
      code: 'SRP01',
      name: 'Sirup Vanila',
      categoryName: 'Dairy',
      categoryId: 'cat-dairy',
      baseUnitId: 'u-ml',
      unitSymbol: 'ml',
      minStockAlert: 100,
      defaultUnitCost: 25000,
      monthlyUsageLimit: 5000,
    })
  })

  it('should default empty numbers: stock and price 0, usage limit none', () => {
    const data = itemPlan([['CUP01', 'Cup', 'Dairy', 'Gram']]).rows[0].data
    expect(data).toMatchObject({ minStockAlert: 0, defaultUnitCost: 0, monthlyUsageLimit: null })
  })

  it('should read Indonesian and English number formats', () => {
    const data = itemPlan([['A1', 'A', 'Dairy', 'gr', '1.500,5', 'Rp 25.000', '1500.5']]).rows[0].data
    expect(data).toMatchObject({ minStockAlert: 1500.5, defaultUnitCost: 25000, monthlyUsageLimit: 1500.5 })
  })

  it('should report bad and negative numbers per field', () => {
    const row = itemPlan([['A1', 'A', 'Dairy', 'gr', 'banyak', '-5', 'x1']]).rows[0]
    expect(row.status).toBe('error')
    expect(row.messages).toEqual([
      'Stok minimum harus berupa angka',
      'Harga acuan tidak boleh negatif',
      'Batas pemakaian harus berupa angka',
    ])
    expect(row.data).toBeNull()
  })

  it('should report unknown category and unit', () => {
    const row = itemPlan([['A1', 'A', 'Susu', 'kg']]).rows[0]
    expect(row.messages).toHaveLength(2)
    expect(row.messages[0]).toContain('Kategori "Susu" tidak ditemukan')
    expect(row.messages[1]).toContain('Satuan "kg" tidak ditemukan')
  })

  it('should report missing required cells', () => {
    const row = itemPlan([[undefined, '', null, '', 1]]).rows[0]
    expect(row.messages).toEqual(
      expect.arrayContaining(['Kode item wajib diisi', 'Nama wajib diisi', 'Kategori wajib diisi.', 'Satuan wajib diisi.']),
    )
  })

  it('should reject codes that exist in the catalog, ignoring case', () => {
    const row = itemPlan([['esp01', 'Duplikat', 'Dairy', 'gr']]).rows[0]
    expect(row.status).toBe('error')
    expect(row.messages[0]).toMatch(/sudah ada di data master/)
  })

  it('should reject codes repeated inside the file and point to the first row', () => {
    const sheet = itemPlan([
      ['NEW1', 'Satu', 'Dairy', 'gr'],
      ['new1', 'Dua', 'Dairy', 'gr'],
    ])
    expect(sheet.rows[0].status).toBe('ok')
    expect(sheet.rows[1].messages).toEqual(['Kode "new1" sudah ada di baris 2 file ini.'])
    expect(sheet.canImport).toBe(false)
    expect(sheet.okCount).toBe(1)
    expect(sheet.errorCount).toBe(1)
  })

  it('should block the whole sheet when any row has an error', () => {
    const sheet = itemPlan([
      ['OK1', 'Baik', 'Dairy', 'gr'],
      ['ESP01', 'Salah', 'Dairy', 'gr'],
    ])
    expect(sheet.canImport).toBe(false)
  })

  it('should tolerate header case, spacing and extra columns, and skip empty rows', () => {
    const header = ['  KODE ', 'nama', 'Kategori', 'satuan', 'Stok_Minimum', 'harga  acuan', 'Batas pemakaian', 'Catatan']
    const sheet = itemPlan([[], ['Z1', 'Zeta', 'Dairy', 'gr', 5, 10, 20, 'abaikan'], [null, ''], ['Z2', 'Zed', 'Dairy', 'ml']], header)
    expect(sheet.rows.map((r) => r.rowNumber)).toEqual([3, 5])
    expect(sheet.canImport).toBe(true)
  })

  it('should flag a missing required column as a sheet error', () => {
    const sheet = itemPlan([['A1', 'A', 'Dairy', 'gr']], ['Kode', 'Nama', 'Kategori'])
    expect(sheet.sheetErrors).toEqual(['Kolom wajib tidak ditemukan: Satuan.'])
    expect(sheet.rows).toEqual([])
    expect(sheet.canImport).toBe(false)
  })

  it('should limit the sheet to 500 data rows but allow exactly 500', () => {
    const make = (count: number) =>
      Array.from({ length: count }, (_, i) => [`C${i}`, `Item ${i}`, 'Dairy', 'gr'])
    expect(itemPlan(make(500)).canImport).toBe(true)
    const tooMany = itemPlan(make(501))
    expect(tooMany.canImport).toBe(false)
    expect(tooMany.sheetErrors[0]).toContain('Maksimal 500 baris')
  })

  it('should enforce schema length limits', () => {
    const row = itemPlan([['K'.repeat(33), 'N'.repeat(81), 'Dairy', 'gr']]).rows[0]
    expect(row.messages).toEqual(['Kode item maksimal 32 karakter', 'Nama maksimal 80 karakter'])
  })

  it('should reject code characters outside the allowed set and strip control characters', () => {
    const rows = itemPlan([
      ['A B', 'x', 'Dairy', 'gr'],
      ['B1', 'Nama\u0007 bersih\nbaris', 'Dairy', 'gr'],
    ]).rows
    expect(rows[0].messages[0]).toContain('hanya huruf, angka')
    expect(rows[1].data?.name).toBe('Nama bersih baris')
  })

  it('should keep formula-looking text as plain text and never evaluate it', () => {
    const row = itemPlan([['F1', '=1+1', 'Dairy', 'gr']]).rows[0]
    expect(row.data?.name).toBe('=1+1')
  })
})

describe('buildImportPlan: categories and vendors', () => {
  it('should flag duplicate categories against the catalog and inside the file', () => {
    const sheet = buildImportPlan(
      { kategori: [['nama'], ['dairy'], ['Teh'], ['TEH'], ['Sirup']] },
      catalog,
    ).categories
    expect(sheet.rows.map((r) => r.status)).toEqual(['error', 'ok', 'error', 'ok'])
    expect(sheet.rows[0].messages[0]).toContain('sudah ada di data master')
    expect(sheet.rows[2].messages[0]).toContain('sudah ada di baris 3')
  })

  it('should validate vendors and keep optional fields as null', () => {
    const sheet = buildImportPlan(
      { vendor: [['Nama', 'Kontak', 'Telepon', 'Alamat'], ['Toko Baru', 'Budi'], ['cv kopi nusantara'], ['', 'x']] },
      catalog,
    ).vendors
    expect(sheet.rows[0].data).toEqual({ name: 'Toko Baru', contactPerson: 'Budi', phone: null, address: null })
    expect(sheet.rows[1].messages[0]).toContain('sudah ada di data master')
    expect(sheet.rows[2].messages).toContain('Nama wajib diisi')
  })

  it('should mark sheets missing from the file as not present', () => {
    const plan = buildImportPlan({ vendor: [['Nama'], ['V1']] }, catalog)
    expect(plan.categories.present).toBe(false)
    expect(plan.items.present).toBe(false)
    expect(plan.vendors.canImport).toBe(true)
  })
})

describe('buildImportPlan: categories created in the same file', () => {
  const kategori: RawTable = [['Nama'], ['Teh']]
  const item: RawTable = [ITEM_HEADER, ['TEH01', 'Teh Melati', 'teh', 'gr']]

  it('should allow items to use a category from the Kategori sheet', () => {
    const plan = buildImportPlan({ kategori, item }, catalog)
    expect(plan.items.canImport).toBe(true)
    expect(plan.items.rows[0].data).toMatchObject({ categoryName: 'Teh', categoryId: null })
  })

  it('should reject that item when the Kategori sheet itself has errors', () => {
    const plan = buildImportPlan({ kategori: [['Nama'], ['Teh'], ['Dairy']], item }, catalog)
    expect(plan.categories.canImport).toBe(false)
    expect(plan.items.rows[0].messages[0]).toContain('masih punya kesalahan')
  })

  it('should prefer an existing category over the file one', () => {
    const plan = buildImportPlan({ item: [ITEM_HEADER, ['D1', 'D', 'Dairy', 'gr']] }, catalog)
    expect(plan.items.rows[0].data?.categoryId).toBe('cat-dairy')
  })
})
