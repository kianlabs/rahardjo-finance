import type { ExcelSheetSpec } from './workbook'

export interface TemplateReferenceItem {
  code: string
  name: string
  categoryName?: string | null
  unitSymbol?: string | null
}

export interface MasterTemplateCatalog {
  categories: { name: string }[]
  units: { name: string; symbol: string }[]
}

function buildGuideSheet(menuName: string, rules: string[]): ExcelSheetSpec {
  return {
    name: 'Petunjuk',
    title: `Petunjuk Pengisian Template — ${menuName}`,
    headers: ['No', 'Aturan Pengisian'],
    rows: [
      [1, 'Isi data mulai dari baris di bawah baris [CONTOH].'],
      [2, 'Baris yang bertanda [CONTOH] adalah contoh format dan TIDAK akan ikut ter-import.'],
      [3, 'Jangan mengubah nama kolom (header) pada baris pertama tabel.'],
      [4, 'Format tanggal wajib YYYY-MM-DD (contoh: 2026-11-15).'],
      [5, 'Format bulan wajib YYYY-MM (contoh: 2026-11).'],
      [6, 'Isi angka murni tanpa huruf (contoh: 150000). Pemisah ribuan/format angka Excel standar juga didukung.'],
      ...rules.map((rule, idx) => [idx + 7, rule]),
    ],
    columnFormats: ['number', 'text'],
    columnWidths: [6, 86],
  }
}

function buildItemReferenceSheet(items?: TemplateReferenceItem[]): ExcelSheetSpec | null {
  if (!items || items.length === 0) return null
  return {
    name: 'Referensi Master Data',
    title: 'Daftar Kode & Nama Item Aktif (Copy-Paste dari Sini)',
    headers: ['Kode Item', 'Nama Item', 'Kategori', 'Satuan Dasar'],
    rows: items.map((item) => [
      item.code,
      item.name,
      item.categoryName ?? '-',
      item.unitSymbol ?? '-',
    ]),
    columnFormats: ['text', 'text', 'text', 'text'],
    columnWidths: [14, 28, 22, 16],
  }
}

/** 0) Template Master Data (Kategori, Vendor, Item + Referensi Satuan) */
export function buildMasterDataTemplateSheets(catalog?: MasterTemplateCatalog): ExcelSheetSpec[] {
  const sampleUnit = catalog?.units[0]?.symbol || 'pack'
  const sampleCategory = catalog?.categories[0]?.name || 'Biji Kopi'
  const unitRows = (catalog?.units ?? []).map((u) => [u.symbol, u.name])
  const categoryRows = (catalog?.categories ?? []).map((c) => [c.name])

  const sheets: ExcelSheetSpec[] = [
    {
      name: 'Kategori',
      headers: ['Nama'],
      rows: [['[CONTOH] Biji Kopi'], ['[CONTOH] Susu & Dairy']],
      columnFormats: ['text'],
      columnWidths: [32],
    },
    {
      name: 'Vendor',
      headers: ['Nama', 'Kontak', 'Telepon', 'Alamat'],
      rows: [
        ['[CONTOH] Pinara', 'Admin Pinara', '081234567890', 'Bandung'],
        ['[CONTOH] Barsol', 'Admin Barsol', '081298765432', 'Bandung'],
      ],
      columnFormats: ['text', 'text', 'text', 'text'],
      columnWidths: [28, 20, 18, 36],
    },
    {
      name: 'Item',
      headers: [
        'Kode',
        'Nama',
        'Kategori',
        'Satuan Dasar',
        'Stok Minimum',
        'Harga Acuan',
        'Batas Pemakaian per Bulan',
      ],
      rows: [
        ['[CONTOH] A0027', 'Reguler Beans Baru', sampleCategory, sampleUnit, 2, 350000, 20],
        ['[CONTOH] A0024', 'Freshmilk Greenfield', 'Susu & Dairy', 'pcs', 10, 21250, 100],
      ],
      columnFormats: ['text', 'text', 'text', 'text', 'number', 'currency', 'number'],
      columnWidths: [16, 28, 22, 16, 16, 18, 26],
    },
  ]

  if (unitRows.length > 0 || categoryRows.length > 0) {
    const maxLen = Math.max(unitRows.length, categoryRows.length)
    const refRows: (string | null)[][] = []
    for (let i = 0; i < maxLen; i += 1) {
      refRows.push([
        unitRows[i]?.[0] ?? '',
        unitRows[i]?.[1] ?? '',
        categoryRows[i]?.[0] ?? '',
      ])
    }
    sheets.push({
      name: 'Referensi Satuan',
      title: 'Daftar Satuan & Kategori yang Sudah Terdaftar di Sistem',
      headers: ['Simbol Satuan', 'Nama Satuan', 'Kategori Terdaftar'],
      rows: refRows,
      columnFormats: ['text', 'text', 'text'],
      columnWidths: [18, 24, 28],
    })
  }

  sheets.push(
    buildGuideSheet('Master Data (Kategori, Vendor, Item)', [
      'Anda boleh mengisi satu sheet saja (misal hanya sheet Item) atau ketiganya sekaligus. Sheet kosong akan dilewati otomatis.',
      'Urutan proses sistem: Kategori → Vendor → Item. Jika menambah kategori baru di sheet Kategori, kategori tersebut langsung bisa dipakai di sheet Item pada file yang sama.',
      'Kolom wajib sheet Item: Kode (unik), Nama, Kategori, dan Satuan Dasar (pakai simbol satuan seperti gr, ml, pcs — lihat sheet Referensi Satuan).',
      'Kolom Stok Minimum, Harga Acuan, dan Batas Pemakaian per Bulan bersifat opsional (boleh kosong / 0).',
      'Impor hanya menambah data baru; kode/nama yang sudah ada di sistem akan ditandai duplikat dan tidak ditimpa.',
    ]),
  )

  return sheets
}

/** 1) Template Revenue Bulanan (mengikuti format Rekapan Bulanan) */
export function buildRevenueTemplateSheets(defaultYearMonth: string): ExcelSheetSpec[] {
  return [
    {
      name: 'Rekapan Bulanan',
      headers: ['Bulan', 'Omzet Moka', 'Tax', 'GoFood', 'Shopee Food', 'Catatan'],
      rows: [
        [defaultYearMonth, 25000000, 2500000, 3500000, 1800000, '[CONTOH] Baris contoh — tidak ikut ter-import'],
      ],
      columnFormats: ['text', 'currency', 'currency', 'currency', 'currency', 'text'],
      columnWidths: [14, 18, 16, 16, 16, 44],
    },
    buildGuideSheet('Pendapatan Bulanan (Rekapan Bulanan)', [
      'Kolom wajib: Bulan (YYYY-MM) dan Omzet Moka. Kolom Tax, GoFood, Shopee Food boleh dikosongkan (dianggap 0).',
      'Nett Income dihitung otomatis oleh sistem: Omzet Moka + Tax + GoFood + Shopee Food.',
      'Satu bulan hanya boleh memiliki satu record pendapatan (duplikat bulan akan ditolak).',
    ]),
  ]
}

/** 2) Template Belanja Bulanan (mengikuti format Budget 2026, membedakan Rencana & Realisasi) */
export function buildMonthlyPurchaseTemplateSheets(
  defaultYearMonth: string,
  referenceItems?: TemplateReferenceItem[],
): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-05`
  const sampleItem = referenceItems?.[0]
  const refSheet = buildItemReferenceSheet(referenceItems)
  return [
    {
      name: 'Budget 2026',
      headers: [
        'Kode Item',
        'Nama Item',
        'QTY Product',
        'Rencana Pembelian',
        'Harga Satuan',
        'Cost',
        'Realisasi Pembelian',
        'Tanggal Transaksi',
        'Vendor',
        'Paid by',
        'Catatan',
      ],
      rows: [
        [
          sampleItem?.code || 'A0027',
          sampleItem?.name || 'Reguler Beans Baru',
          '1 kg / pack',
          20,
          350000,
          3500000,
          10,
          sampleDate,
          'Pinara',
          'Kas Toko',
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: [
        'text',
        'text',
        'text',
        'number',
        'currency',
        'currency',
        'number',
        'date',
        'text',
        'text',
        'text',
      ],
      columnWidths: [14, 24, 16, 20, 16, 16, 20, 18, 22, 16, 42],
    },
    ...(refSheet ? [refSheet] : []),
    buildGuideSheet('Belanja Bulanan (Budget 2026)', [
      'Kolom wajib: Kode Item atau Nama Item (copy-paste dari sheet Referensi Master Data), Rencana Pembelian, Cost, Realisasi Pembelian.',
      'Perhatikan: isi Realisasi Pembelian sesuai SATUAN DASAR item (misal gr/ml/pcs) agar HPP dan Stok Gudang akurat.',
      'Harga Total dan Budget dihitung otomatis oleh sistem dari Harga Satuan × Rencana Pembelian.',
      `Jika Tanggal Transaksi diisi, bulannya harus cocok dengan periode yang dipilih (${defaultYearMonth}).`,
    ]),
  ]
}

/** 3) Template Gudang (mengikuti format Data Stok Gudang) */
export function buildWarehouseStockTemplateSheets(
  defaultYearMonth: string,
  referenceItems?: TemplateReferenceItem[],
): ExcelSheetSpec[] {
  const sampleExpiry = `${defaultYearMonth}-28`
  const sampleItem = referenceItems?.[0]
  const refSheet = buildItemReferenceSheet(referenceItems)
  return [
    {
      name: 'Data Stok Gudang',
      headers: [
        'Kode Barang',
        'Nama Barang',
        'Stok Awal',
        'Barang Keluar',
        'Harga per Unit',
        'Tanggal Kadaluarsa',
        'Nama Pemasok',
        'Catatan',
      ],
      rows: [
        [
          sampleItem?.code || 'A0001',
          sampleItem?.name || 'Coklat',
          3,
          4,
          215000,
          sampleExpiry,
          'Zacky',
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: ['text', 'text', 'number', 'number', 'currency', 'date', 'text', 'text'],
      columnWidths: [14, 24, 14, 16, 18, 20, 22, 42],
    },
    ...(refSheet ? [refSheet] : []),
    buildGuideSheet('Data Stok Gudang', [
      'Kolom wajib: Kode Barang atau Nama Barang (copy-paste dari sheet Referensi Master Data) dan Stok Awal.',
      'Barang Masuk (dari Realisasi Belanja Bulanan), Stok Akhir, Status Stok, dan Total Nilai Stok dihitung otomatis oleh sistem.',
      'Item yang sudah memiliki catatan stok pada bulan terpilih akan ditolak agar tidak duplikat.',
      'Buah dan Es Batu langsung ke Bar (tidak masuk Gudang).',
    ]),
  ]
}

/** 4) Template Daily Report Shift (mengikuti format Daily Report) */
export function buildDailyShiftTemplateSheets(
  defaultYearMonth: string,
  referenceItems?: TemplateReferenceItem[],
): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-01`
  const sampleItem = referenceItems?.[0]
  const refSheet = buildItemReferenceSheet(referenceItems)
  return [
    {
      name: 'Daily Report',
      headers: [
        'Tanggal',
        'Shift',
        'Kode Bahan',
        'Nama Bahan',
        'Open',
        'Masuk',
        'Terjual (Sold)',
        'Kalibrasi',
        'Rusak',
        'Alasan Rusak',
      ],
      rows: [
        [
          sampleDate,
          'SHIFT_1',
          sampleItem?.code || 'A0027',
          sampleItem?.name || 'Reguler Beans Baru',
          10,
          2,
          3,
          0.5,
          0,
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: [
        'date',
        'text',
        'text',
        'text',
        'number',
        'number',
        'number',
        'number',
        'number',
        'text',
      ],
      columnWidths: [14, 12, 14, 24, 12, 12, 16, 12, 12, 42],
    },
    ...(refSheet ? [refSheet] : []),
    buildGuideSheet('Daily Report Shift', [
      `Kolom wajib: Tanggal (YYYY-MM-DD, harus di bulan ${defaultYearMonth}), Shift (SHIFT_1 atau SHIFT_2), dan Kode Bahan/Nama Bahan (lihat sheet Referensi Master Data).`,
      'Kolom Close (Stok Akhir) dihitung otomatis: Open + Masuk − Terjual − Kalibrasi − Rusak.',
      'Import akan membuat/memperbarui draf laporan shift pada tanggal dan shift tersebut. Laporan yang sudah SUBMITTED/LOCKED tidak dapat ditimpa.',
    ]),
  ]
}

/** 5) Template HPP & Laba Rugi (Import Pengeluaran Tidak Langsung / Biaya Operasional) */
export function buildPnlExpenseTemplateSheets(
  defaultYearMonth: string,
  referenceCategories?: string[],
): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-10`
  const sampleCategory = referenceCategories?.[0] || 'Listrik & Air'
  const sheets: ExcelSheetSpec[] = [
    {
      name: 'Pengeluaran Laba Rugi',
      headers: ['Tanggal', 'Kategori Pengeluaran', 'Nominal', 'Referensi Pembayaran', 'Catatan'],
      rows: [
        [
          sampleDate,
          sampleCategory,
          1250000,
          'TRF-001',
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: ['date', 'text', 'currency', 'text', 'text'],
      columnWidths: [14, 26, 18, 22, 42],
    },
  ]

  if (referenceCategories && referenceCategories.length > 0) {
    sheets.push({
      name: 'Referensi Kategori',
      title: 'Daftar Kategori Pengeluaran Aktif (Copy-Paste dari Sini)',
      headers: ['Nama Kategori'],
      rows: referenceCategories.map((name) => [name]),
      columnFormats: ['text'],
      columnWidths: [32],
    })
  }

  sheets.push(
    buildGuideSheet('HPP & Laba Rugi (Pengeluaran Tidak Langsung)', [
      `Kolom wajib: Tanggal (YYYY-MM-DD, harus di bulan ${defaultYearMonth}), Kategori Pengeluaran (harus terdaftar), dan Nominal (> 0).`,
      'Pendapatan Kotor, HPP aktual (Weighted Average), Laba Kotor, dan Laba Bersih tetap dihitung otomatis oleh sistem; Insentif & PPh diisi di halaman Laba Rugi.',
    ]),
  )

  return sheets
}

export function buildFinancialRecapTemplateSheets(defaultYearMonth: string): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-01`
  return [
    {
      name: 'Rekapan Keuangan',
      headers: [
        'Tanggal',
        'Omzet Moka',
        'Tax',
        'GoFood',
        'Shopee Food',
        'Operasional',
        'Listrik/Air',
        'My Republik',
        'Pajak',
        'Iuran',
        'Gaji',
        'Sewa Tempat',
        'Saldo Uang Cash',
        'Catatan',
      ],
      rows: [
        [
          sampleDate,
          1250000,
          0,
          150000,
          0,
          50000,
          0,
          0,
          0,
          0,
          90000,
          0,
          450000,
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: [
        'date',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'currency',
        'text',
      ],
      columnWidths: [14, 16, 14, 14, 14, 15, 14, 14, 14, 14, 14, 15, 16, 40],
    },
    buildGuideSheet('Rekapan Keuangan (Input Harian)', [
      'Kolom wajib: Tanggal (format YYYY-MM-DD, unik per tanggal) dan Omzet Moka (>= 0). Kolom lain boleh dikosongkan atau diisi 0.',
      'Tax = khusus PB1 titipan pelanggan di Omzet Moka. Pajak = khusus PPh/pajak pemilik di luar PB1.',
      'Operasional = biaya harian non-bahan baku (bahan baku dicatat di Belanja Bulanan agar HPP tidak dobel).',
      'Nett Income, Total Pengeluaran, Surplus Kas, Cash Balancing, Selisih Cash, dan Presentase Profit dihitung otomatis oleh sistem.',
    ]),
  ]
}
