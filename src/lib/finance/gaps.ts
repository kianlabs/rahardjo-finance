export const financeListEmpty = {
  expenseCategories: {
    title: 'Belum ada kategori',
    detail: 'Kategori pengeluaran diisi oleh admin. Tidak ada kategori bawaan.',
  },
  expenses: {
    title: 'Belum ada pengeluaran',
    detail: 'Pengeluaran lain yang sudah disimpan akan muncul di daftar ini.',
  },
  budgetLines: {
    title: 'Belum ada baris anggaran',
    detail: 'Anggaran adalah rencana, bukan pengeluaran. Tambahkan rencana per kategori.',
  },
  purchases: {
    title: 'Belum ada pembelian',
    detail: 'Pembelian mencatat pesanan ke vendor. Jumlah pembelian bukan HPP dan tidak menambah stok.',
  },
  revenues: {
    title: 'Belum ada data pendapatan bulanan',
    detail: 'Tambahkan rekap pendapatan per bulan (Omzet Moka, Tax, GoFood, Shopee Food) untuk menghitung Nett Income otomatis.',
  },
  monthlyPurchases: {
    title: 'Belum ada data belanja bulanan',
    detail: 'Tambahkan catatan rencana dan realisasi belanja untuk bulan ini agar Total Budget dan Total Cost terhitung otomatis.',
  },
  warehouseStocks: {
    title: 'Belum ada data stok gudang',
    detail: 'Tambahkan catatan stok gudang per item untuk bulan ini. Barang Masuk terisi otomatis dari Realisasi Belanja Bulanan (kecuali Buah dan Es Batu yang langsung ke Bar).',
  },
  financialRecaps: {
    title: 'Belum ada data rekapan keuangan',
    detail: 'Tambahkan input harian per tanggal untuk menghitung Nett Income, Total Pengeluaran, Laba, Cash Balancing, dan Presentase Profit otomatis per bulan.',
  },
} as const

export type FinanceListEmptyKey = keyof typeof financeListEmpty
