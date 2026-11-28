export type PageId =
  | 'dashboard'
  | 'master'
  | 'monthly'
  | 'warehouse'
  | 'daily'
  | 'shift'
  | 'revenue'
  | 'monthlyPurchase'
  | 'budget'
  | 'purchase'
  | 'expense'
  | 'hpp'
  | 'finance'
  | 'financialRecap'
  | 'settings'
  | 'reports'
  | 'users'

export type NavGroup = 'operational' | 'finance' | 'system'

export interface PageMeta {
  id: PageId
  label: string
  title: string
  subtitle: string
  section: 'main' | 'operational'
  group: NavGroup
}

// Exactly preserved order for operational keys to ensure access.test.ts compatibility:
// ['dashboard', 'master', 'monthly', 'warehouse', 'daily', 'shift']
export const PAGES: Record<PageId, PageMeta> = {
  dashboard: {
    id: 'dashboard',
    label: 'Beranda',
    title: 'Beranda',
    subtitle: 'Ringkasan operasional dan keuangan Rahardjo Coffee',
    section: 'operational',
    group: 'operational',
  },
  master: {
    id: 'master',
    label: 'Master Data',
    title: 'Master Data',
    subtitle: 'Kategori, satuan, vendor, item, dan konversi',
    section: 'operational',
    group: 'operational',
  },
  monthly: {
    id: 'monthly',
    label: 'Rekap Bulanan',
    title: 'Rekap Bulanan',
    subtitle: 'Data akumulasi pemakaian bahan dan perbandingan batas toleransi',
    section: 'operational',
    group: 'operational',
  },
  warehouse: {
    id: 'warehouse',
    label: 'Gudang',
    title: 'Stok Gudang',
    subtitle: 'Stok awal, barang masuk dari realisasi belanja, barang keluar, stok akhir, dan nilai stok gudang',
    section: 'operational',
    group: 'operational',
  },
  daily: {
    id: 'daily',
    label: 'Laporan Harian',
    title: 'Laporan Harian',
    subtitle: 'Shift 1 (Pagi) & Shift 2 (Sore) - Daily Beverage Inventory',
    section: 'operational',
    group: 'operational',
  },
  shift: {
    id: 'shift',
    label: 'Laporan Shift',
    title: 'Laporan Shift',
    subtitle: 'Formulir pencatatan operasional per shift kerja barista',
    section: 'operational',
    group: 'operational',
  },
  revenue: {
    id: 'revenue',
    label: 'Pendapatan',
    title: 'Pendapatan Bulanan',
    subtitle: 'Rekap bulanan Omzet Moka, Tax, GoFood, Shopee Food, dan Nett Income',
    section: 'main',
    group: 'finance',
  },
  monthlyPurchase: {
    id: 'monthlyPurchase',
    label: 'Belanja Bulanan',
    title: 'Belanja Bulanan',
    subtitle: 'Rencana pembelian, realisasi, budget, dan cost aktual per bulan',
    section: 'main',
    group: 'finance',
  },
  budget: {
    id: 'budget',
    label: 'Budget',
    title: 'Budget & Anggaran',
    subtitle: 'Perencanaan dan alokasi anggaran operasional tahun 2026',
    section: 'main',
    group: 'finance',
  },
  purchase: {
    id: 'purchase',
    label: 'Pembelian',
    title: 'Pembelian',
    subtitle: 'Pesanan ke vendor. Bukan HPP dan tidak menambah stok.',
    section: 'main',
    group: 'finance',
  },
  expense: {
    id: 'expense',
    label: 'Pengeluaran',
    title: 'Pengeluaran',
    subtitle: 'Pencatatan biaya operasional dan beban tidak langsung',
    section: 'main',
    group: 'finance',
  },
  hpp: {
    id: 'hpp',
    label: 'HPP & Pemakaian',
    title: 'HPP & Pemakaian',
    subtitle: 'Analisis konsumsi bahan baku dan simulasi persentase HPP',
    section: 'main',
    group: 'finance',
  },
  finance: {
    id: 'finance',
    label: 'Laba Rugi',
    title: 'Laba Rugi',
    subtitle: 'Laporan laba kotor, HPP aktual, dan laba bersih',
    section: 'main',
    group: 'finance',
  },
  financialRecap: {
    id: 'financialRecap',
    label: 'Rekapan Keuangan',
    title: 'Rekapan Keuangan',
    subtitle: 'Input harian dan rekap bulanan otomatis Nett Income, Pengeluaran, Laba, dan Cash Balancing',
    section: 'main',
    group: 'finance',
  },
  settings: {
    id: 'settings',
    label: 'Pengaturan & Backup',
    title: 'Pengaturan & Backup',
    subtitle: 'Audit log dan cadangan data',
    section: 'main',
    group: 'system',
  },
  reports: {
    id: 'reports',
    label: 'Laporan',
    title: 'Laporan',
    subtitle: 'Arsip dan ekspor laporan berkala Rahardjo Coffee',
    section: 'main',
    group: 'system',
  },
  users: {
    id: 'users',
    label: 'Pengguna',
    title: 'Pengguna & Akses',
    subtitle: 'Tambah akun staf, reset PIN, dan aktif/nonaktifkan akses',
    section: 'main',
    group: 'system',
  },
}

// Nav items ordered according to UI prototype (1_beranda.html)
export const OPERATIONAL_NAV_ITEMS: PageId[] = [
  'dashboard',
  'warehouse',
  'shift',
  'daily',
  'monthly',
  'master',
]

export const FINANCE_NAV_ITEMS: PageId[] = [
  'revenue',
  'monthlyPurchase',
  'budget',
  'purchase',
  'expense',
  'hpp',
  'finance',
  'financialRecap',
]

export const SYSTEM_NAV_ITEMS: PageId[] = [
  'settings',
  'reports',
  'users',
]
