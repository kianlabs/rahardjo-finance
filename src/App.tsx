import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { Toaster } from 'sonner'

import { PAGE_PATHS, pageIdFromPath } from '@/app/navigation'
import {
  loadBudgetPage,
  loadDailyReportPage,
  loadDashboardPage,
  loadExpensePage,
  loadFinancePage,
  loadFinancialRecapPage,
  loadMasterDataPanel,
  loadMonthlyPage,
  loadMonthlyPurchasePage,
  loadPurchasePage,
  loadRevenuePage,
  loadReportsPage,
  loadSettingsPage,
  loadShiftPage,
  loadUsersPage,
  loadWarehousePage,
  preloadPagesWhenIdle,
} from '@/app/pageChunks'
import { AppLoading } from '@/components/common/AppLoading'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { AppLayout } from '@/components/layout/AppLayout'
import { Skeleton } from '@/components/ui/skeleton'
import { AccessDeniedState, OfflineNotice } from '@/components/ui/states'
import { allowedPages, canAccess, defaultPageFor } from '@/lib/auth/access'
import type { UserProfile } from '@/lib/auth/types'
import { useAuth } from '@/lib/auth/useAuth'
import { LoginPage } from '@/pages/LoginPage'
import { PAGES, type PageId } from '@/types/navigation'

const MasterDataPanel = lazy(() => loadMasterDataPanel().then((m) => ({ default: m.MasterDataPanel })))
const BudgetPage = lazy(() => loadBudgetPage().then((m) => ({ default: m.BudgetPage })))
const DailyReportPage = lazy(() => loadDailyReportPage().then((m) => ({ default: m.DailyReportPage })))
const DashboardPage = lazy(() => loadDashboardPage().then((m) => ({ default: m.DashboardPage })))
const ExpensePage = lazy(() => loadExpensePage().then((m) => ({ default: m.ExpensePage })))
const FinancePage = lazy(() => loadFinancePage().then((m) => ({ default: m.FinancePage })))
const FinancialRecapPage = lazy(() =>
  loadFinancialRecapPage().then((m) => ({ default: m.FinancialRecapPage })),
)
const MonthlyPage = lazy(() => loadMonthlyPage().then((m) => ({ default: m.MonthlyPage })))
const MonthlyPurchasePage = lazy(() =>
  loadMonthlyPurchasePage().then((m) => ({ default: m.MonthlyPurchasePage })),
)
const PurchasePage = lazy(() => loadPurchasePage().then((m) => ({ default: m.PurchasePage })))
const RevenuePage = lazy(() => loadRevenuePage().then((m) => ({ default: m.RevenuePage })))
const ReportsPage = lazy(() => loadReportsPage().then((m) => ({ default: m.ReportsPage })))
const SettingsPage = lazy(() => loadSettingsPage().then((m) => ({ default: m.SettingsPage })))
const ShiftPage = lazy(() => loadShiftPage().then((m) => ({ default: m.ShiftPage })))
const UsersPage = lazy(() => loadUsersPage().then((m) => ({ default: m.UsersPage })))
const WarehousePage = lazy(() => loadWarehousePage().then((m) => ({ default: m.WarehousePage })))
function renderPage(page: PageId, onNavigate: (page: PageId) => void, isAdmin: boolean): ReactNode {
  switch (page) {
    case 'dashboard':
      return <DashboardPage onNavigate={onNavigate} showFinance={isAdmin} />
    case 'master':
      return <MasterDataPanel isAdmin={isAdmin} />
    case 'warehouse':
      return <WarehousePage showCosts={isAdmin} />
    case 'daily':
      return <DailyReportPage showRevenue={isAdmin} />
    case 'shift':
      return <ShiftPage />
    case 'monthly':
      return <MonthlyPage canEditLimits={isAdmin} onNavigate={onNavigate} />
    case 'hpp':
      return <FinancePage view="hpp" onNavigate={onNavigate} />
    case 'finance':
      return <FinancePage view="pnl" onNavigate={onNavigate} />
    case 'financialRecap':
      return <FinancialRecapPage />
    case 'revenue':
      return <RevenuePage onNavigate={onNavigate} />
    case 'monthlyPurchase':
      return <MonthlyPurchasePage />
    case 'budget':
      return <BudgetPage />
    case 'purchase':
      return <PurchasePage />
    case 'expense':
      return <ExpensePage onNavigate={onNavigate} />
    case 'reports':
      return <ReportsPage />
    case 'settings':
      return <SettingsPage />
    case 'users':
      return <UsersPage />
  }
}

function MainLayout({ profile }: { profile: UserProfile }) {
  const role = profile.role
  useEffect(() => preloadPagesWhenIdle(allowedPages(role)), [role])
  const navigate = useNavigate()
  const location = useLocation()
  const defaultPage = defaultPageFor(profile.role)
  const requestedPage = pageIdFromPath(location.pathname)

  // Navigation visibility is UX only; RLS enforces the real boundary.
  if (!requestedPage) {
    return <Navigate to={PAGE_PATHS[defaultPage]} replace />
  }

  const meta = PAGES[requestedPage]
  const hasAccess = canAccess(profile.role, requestedPage)
  const subtitle =
    requestedPage === 'dashboard' && profile.role !== 'ADMIN'
      ? 'Ringkasan operasional shift dan stok hari ini'
      : meta.subtitle

  function handleNavigate(page: PageId) {
    const target = canAccess(profile.role, page) ? page : defaultPage
    navigate(PAGE_PATHS[target])
  }

  return (
    <AppLayout
      role={profile.role}
      activePage={requestedPage}
      title={meta.title}
      subtitle={subtitle}
    >
      {!hasAccess ? (
        <AccessDeniedState onBackToHome={() => navigate(PAGE_PATHS[defaultPage], { replace: true })} />
      ) : (
        <ErrorBoundary key={requestedPage}>
          <Suspense fallback={<Skeleton className="h-96 rounded-xl" aria-label="Memuat halaman" />}>
            {renderPage(requestedPage, handleNavigate, profile.role === 'ADMIN')}
          </Suspense>
        </ErrorBoundary>
      )}
    </AppLayout>
  )
}

function useClearCacheOnSignOut(signedIn: boolean) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!signedIn) queryClient.clear()
  }, [signedIn, queryClient])
}


function App() {
  const { status, profile } = useAuth()
  const signedIn = status !== 'loading' && status !== 'signedOut' && Boolean(profile)
  useClearCacheOnSignOut(signedIn || status === 'loading')

  return (
    <>
      <Toaster richColors closeButton position="top-right" />
      <OfflineNotice />
      {status === 'loading' ? (
        <AppLoading />
      ) : !signedIn || !profile ? (
        <LoginPage />
      ) : (
        <Routes>
          <Route path="*" element={<MainLayout profile={profile} />} />
        </Routes>
      )}
    </>
  )
}

export default App
