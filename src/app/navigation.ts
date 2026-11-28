import {
  Banknote,
  BarChart3,
  Calculator,
  CalendarDays,
  ClipboardList,
  Database,
  FileText,
  LayoutDashboard,
  Package,
  Percent,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import {
  FINANCE_NAV_ITEMS,
  OPERATIONAL_NAV_ITEMS,
  PAGES,
  SYSTEM_NAV_ITEMS,
  type PageId,
} from '@/types/navigation'

export const PAGE_PATHS: Record<PageId, string> = {
  dashboard: '/',
  warehouse: '/gudang',
  shift: '/shift',
  daily: '/harian',
  monthly: '/bulanan',
  master: '/master',
  revenue: '/pendapatan',
  monthlyPurchase: '/belanja-bulanan',
  budget: '/budget',
  purchase: '/pembelian',
  expense: '/pengeluaran',
  hpp: '/hpp',
  finance: '/laba-rugi',
  financialRecap: '/rekapan-keuangan',
  settings: '/pengaturan',
  reports: '/laporan',
  users: '/pengguna',
}

export const PAGE_ICONS: Record<PageId, LucideIcon> = {
  dashboard: LayoutDashboard,
  warehouse: Package,
  shift: ClipboardList,
  daily: CalendarDays,
  monthly: BarChart3,
  master: Database,
  revenue: Banknote,
  monthlyPurchase: ShoppingBag,
  budget: Wallet,
  purchase: ShoppingCart,
  expense: Receipt,
  hpp: Percent,
  finance: TrendingUp,
  financialRecap: Calculator,
  settings: Settings,
  reports: FileText,
  users: UsersRound,
}

export interface NavGroupConfig {
  label: string
  items: PageId[]
}

export const NAV_GROUPS: NavGroupConfig[] = [
  { label: 'Operasional', items: OPERATIONAL_NAV_ITEMS },
  { label: 'Keuangan', items: FINANCE_NAV_ITEMS },
  { label: 'Sistem', items: SYSTEM_NAV_ITEMS },
]

const PATH_TO_PAGE = new Map<string, PageId>([
  ...(Object.keys(PAGE_PATHS) as PageId[]).map((id): [string, PageId] => [PAGE_PATHS[id], id]),
  ['/keuangan', 'finance'],
])

export function pageIdFromPath(pathname: string): PageId | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return PATH_TO_PAGE.get(normalized)
}

export function pageLabel(id: PageId): string {
  return PAGES[id].label
}
