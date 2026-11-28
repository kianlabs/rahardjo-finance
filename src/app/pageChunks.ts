import type { PageId } from '@/types/navigation'
import { pageIdFromPath } from './navigation'

type ChunkLoader = () => Promise<unknown>

// Single source of truth for lazy page chunks: App.tsx renders them, preloading warms them.
export const loadMasterDataPanel = () => import('@/components/master/MasterDataPanel')
export const loadBudgetPage = () => import('@/pages/BudgetPage')
export const loadDailyReportPage = () => import('@/pages/DailyReportPage')
export const loadDashboardPage = () => import('@/pages/DashboardPage')
export const loadExpensePage = () => import('@/pages/ExpensePage')
export const loadFinancePage = () => import('@/pages/FinancePage')
export const loadFinancialRecapPage = () => import('@/pages/FinancialRecapPage')
export const loadMonthlyPage = () => import('@/pages/MonthlyPage')
export const loadMonthlyPurchasePage = () => import('@/pages/MonthlyPurchasePage')
export const loadPurchasePage = () => import('@/pages/PurchasePage')
export const loadRevenuePage = () => import('@/pages/RevenuePage')
export const loadReportsPage = () => import('@/pages/ReportsPage')
export const loadSettingsPage = () => import('@/pages/SettingsPage')
export const loadShiftPage = () => import('@/pages/ShiftPage')
export const loadUsersPage = () => import('@/pages/UsersPage')
export const loadWarehousePage = () => import('@/pages/WarehousePage')

const PAGE_LOADERS: Record<PageId, ChunkLoader> = {
  dashboard: loadDashboardPage,
  master: loadMasterDataPanel,
  warehouse: loadWarehousePage,
  daily: loadDailyReportPage,
  shift: loadShiftPage,
  monthly: loadMonthlyPage,
  hpp: loadFinancePage,
  finance: loadFinancePage,
  financialRecap: loadFinancialRecapPage,
  revenue: loadRevenuePage,
  monthlyPurchase: loadMonthlyPurchasePage,
  budget: loadBudgetPage,
  purchase: loadPurchasePage,
  expense: loadExpensePage,
  reports: loadReportsPage,
  settings: loadSettingsPage,
  users: loadUsersPage,
}

/** Starts downloading a page chunk. Failures are ignored: React.lazy retries on render. */
export function preloadPage(page: PageId): void {
  PAGE_LOADERS[page]().catch(() => undefined)
}

function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key?.startsWith('sb-') && key.endsWith('-auth-token')) return true
    }
  } catch {
    // Storage can be blocked; skip the optimisation.
  }
  return false
}

/** Runs before auth resolves so the chunk downloads in parallel with session restore and profile fetch. */
export function preloadCurrentPageForReturningUser(pathname: string): void {
  const page = pageIdFromPath(pathname)
  if (page && hasStoredSession()) preloadPage(page)
}

/** Warms the remaining pages once the browser is idle so navigation does not wait on a download. */
export function preloadPagesWhenIdle(pages: PageId[]): void {
  const run = () => pages.forEach(preloadPage)
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 4000 })
    return
  }
  setTimeout(run, 2000)
}
