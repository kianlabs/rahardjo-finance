import type { ExcelSheetSpec } from './workbook'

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
      [6, 'Isi angka murni tanpa "Rp", tanpa titik ribuan, dan tanpa huruf (contoh: 150000).'],
      ...rules.map((rule, idx) => [idx + 7, rule]),
    ],
    columnFormats: ['number', 'text'],
    columnWidths: [6, 84],
  }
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
export function buildMonthlyPurchaseTemplateSheets(defaultYearMonth: string): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-05`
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
          'ESP01',
          'Espresso Blend',
          '1 kg / pack',
          10,
          185000,
          1850000,
          10,
          sampleDate,
          'Roastery Nusantara',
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
    buildGuideSheet('Belanja Bulanan (Budget 2026)', [
      'Kolom wajib: Kode Item atau Nama Item (harus terdaftar di Master Data), Rencana Pembelian, Cost, Realisasi Pembelian.',
      'Perhatikan: kolom "Rencana Pembelian" (target qty) dan "Realisasi Pembelian" (qty aktual dibeli) dibedakan jelas.',
      'Harga Total dan Budget dihitung otomatis oleh sistem dari Harga Satuan × Rencana Pembelian.',
      `Jika Tanggal Transaksi diisi, bulannya harus cocok dengan periode yang dipilih (${defaultYearMonth}).`,
    ]),
  ]
}

/** 3) Template Gudang (mengikuti format Data Stok Gudang) */
export function buildWarehouseStockTemplateSheets(defaultYearMonth: string): ExcelSheetSpec[] {
  const sampleExpiry = `${defaultYearMonth}-28`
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
          'ESP01',
          'Espresso Blend',
          15,
          0,
          185000,
          sampleExpiry,
          'Roastery Nusantara',
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: ['text', 'text', 'number', 'number', 'currency', 'date', 'text', 'text'],
      columnWidths: [14, 24, 14, 16, 18, 20, 22, 42],
    },
    buildGuideSheet('Data Stok Gudang', [
      'Kolom wajib: Kode Barang atau Nama Barang (harus terdaftar di Master Data) dan Stok Awal.',
      'Barang Masuk (dari Realisasi Belanja Bulanan), Stok Akhir, Status Stok, dan Total Nilai Stok dihitung otomatis oleh sistem.',
      'Item yang sudah memiliki catatan stok pada bulan terpilih akan ditolak agar tidak duplikat.',
      'Buah dan Es Batu langsung ke Bar (tidak masuk Gudang).',
    ]),
  ]
}

/** 4) Template Daily Report Shift (mengikuti format Daily Report) */
export function buildDailyShiftTemplateSheets(defaultYearMonth: string): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-01`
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
          'ESP01',
          'Espresso Blend',
          1000,
          500,
          420,
          30,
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
    buildGuideSheet('Daily Report Shift', [
      `Kolom wajib: Tanggal (YYYY-MM-DD, harus di bulan ${defaultYearMonth}), Shift (SHIFT_1 atau SHIFT_2), dan Kode Bahan/Nama Bahan (harus aktif di Master Data).`,
      'Kolom Close (Stok Akhir) dihitung otomatis: Open + Masuk − Terjual − Kalibrasi − Rusak.',
      'Import akan membuat/memperbarui draf laporan shift pada tanggal dan shift tersebut. Laporan yang sudah SUBMITTED/LOCKED tidak dapat ditimpa.',
    ]),
  ]
}

/** 5) Template HPP & Laba Rugi (Import Pengeluaran Tidak Langsung / Biaya Operasional) */
export function buildPnlExpenseTemplateSheets(defaultYearMonth: string): ExcelSheetSpec[] {
  const sampleDate = `${defaultYearMonth}-10`
  return [
    {
      name: 'Pengeluaran Laba Rugi',
      headers: ['Tanggal', 'Kategori Pengeluaran', 'Nominal', 'Referensi Pembayaran', 'Catatan'],
      rows: [
        [
          sampleDate,
          'Listrik & Air',
          1250000,
          'TRF-001',
          '[CONTOH] Baris contoh — tidak ikut ter-import',
        ],
      ],
      columnFormats: ['date', 'text', 'currency', 'text', 'text'],
      columnWidths: [14, 26, 18, 22, 42],
    },
    buildGuideSheet('HPP & Laba Rugi (Pengeluaran Tidak Langsung)', [
      `Kolom wajib: Tanggal (YYYY-MM-DD, harus di bulan ${defaultYearMonth}), Kategori Pengeluaran (harus terdaftar & aktif), dan Nominal (> 0).`,
      'Pendapatan Kotor, HPP aktual (Weighted Average), Laba Kotor, dan Laba Bersih tetap dihitung otomatis oleh sistem; Insentif diisi manual di halaman Laba Rugi dan Pajak mengikuti input Rekapan Keuangan.',
    ]),
  ]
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
