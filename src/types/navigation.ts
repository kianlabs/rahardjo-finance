export type PageId =
  | 'dashboard'
  | 'master'
  | 'monthly'
  | 'budget'
  | 'purchase'
  | 'finance'
  | 'expense'
  | 'hpp'
  | 'reports'
  | 'settings'
  | 'warehouse'
  | 'daily'
  | 'shift'

export interface PageMeta {
  id: PageId
  label: string
  title: string
  subtitle: string
  section: 'main' | 'operational'
}

export const PAGES: Record<PageId, PageMeta> = {
  dashboard: {
    id: 'dashboard',
    label: 'Beranda',
    title: 'Beranda',
    subtitle: 'Ringkasan operasional Rahardjo Coffee',
    section: 'operational',
  },
  master: {
    id: 'master',
    label: 'Master Data',
    title: 'Master Data',
    subtitle: 'Kategori, satuan, vendor, item, dan konversi',
    section: 'operational',
  },
  monthly: {
    id: 'monthly',
    label: 'Rekap Bulanan',
    title: 'Rekap Bulanan',
    subtitle: 'Data akumulasi pemakaian bahan dan perbandingan batas toleransi',
    section: 'operational',
  },
  budget: {
    id: 'budget',
    label: 'Budget',
    title: 'Budget & Anggaran',
    subtitle: 'Perencanaan dan alokasi anggaran operasional tahun 2026',
    section: 'main',
  },
  purchase: {
    id: 'purchase',
    label: 'Pembelian',
    title: 'Pembelian',
    subtitle: 'Pesanan ke vendor. Bukan HPP dan tidak menambah stok.',
    section: 'main',
  },
  finance: {
    id: 'finance',
    label: 'Laba Rugi',
    title: 'Laba Rugi',
    subtitle: 'Laporan laba kotor, HPP aktual, dan laba bersih',
    section: 'main',
  },
  expense: {
    id: 'expense',
    label: 'Pengeluaran',
    title: 'Pengeluaran',
    subtitle: 'Pencatatan biaya operasional dan beban tidak langsung',
    section: 'main',
  },
  hpp: {
    id: 'hpp',
    label: 'HPP & Pemakaian',
    title: 'HPP & Pemakaian',
    subtitle: 'Analisis konsumsi bahan baku dan simulasi persentase HPP',
    section: 'main',
  },
  reports: {
    id: 'reports',
    label: 'Laporan',
    title: 'Laporan',
    subtitle: 'Arsip dan ekspor laporan berkala Rahardjo Coffee',
    section: 'main',
  },
  settings: {
    id: 'settings',
    label: 'Pengaturan',
    title: 'Pengaturan',
    subtitle: 'Audit log dan cadangan data',
    section: 'main',
  },
  warehouse: {
    id: 'warehouse',
    label: 'Gudang & Stok',
    title: 'Gudang & Stok',
    subtitle: 'Data stok bahan baku dan perlengkapan',
    section: 'operational',
  },
  daily: {
    id: 'daily',
    label: 'Laporan Harian',
    title: 'Laporan Harian',
    subtitle: 'Shift 1 (Pagi) & Shift 2 (Sore) - Daily Beverage Inventory',
    section: 'operational',
  },
  shift: {
    id: 'shift',
    label: 'Laporan Shift',
    title: 'Laporan Shift',
    subtitle: 'Formulir pencatatan operasional per shift kerja barista',
    section: 'operational',
  },
}
