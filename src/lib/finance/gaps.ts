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
} as const

export type FinanceListEmptyKey = keyof typeof financeListEmpty
