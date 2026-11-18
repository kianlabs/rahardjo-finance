import { useState } from 'react'
import { Toaster } from 'sonner'

import { AppLayout } from './components/layout/AppLayout'
import { AppLoading } from './components/common/AppLoading'
import { Card } from './components/common/Card'
import { OfflineNotice } from './components/ui/states'
import { canAccess, defaultPageFor } from './lib/auth/access'
import { useAuth } from './lib/auth/useAuth'
import type { UserProfile } from './lib/auth/types'
import { MasterDataPanel } from './components/master/MasterDataPanel'
import { BudgetPage } from './pages/BudgetPage'
import { DailyReportPage } from './pages/DailyReportPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExpensePage } from './pages/ExpensePage'
import { FinancePage } from './pages/FinancePage'
import { LoginPage } from './pages/LoginPage'
import { MonthlyPage } from './pages/MonthlyPage'
import { PurchasePage } from './pages/PurchasePage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { ShiftPage } from './pages/ShiftPage'
import { WarehousePage } from './pages/WarehousePage'
import { PAGES, type PageId } from './types/navigation'

function renderPageContent(
  page: PageId,
  onNavigate: (page: PageId) => void,
  isAdmin: boolean,
) {
  switch (page) {
    case 'dashboard':
      return <DashboardPage onNavigate={onNavigate} showFinance={isAdmin} />
    case 'master':
      return <MasterDataPanel isAdmin={isAdmin} />
    case 'warehouse':
      return <WarehousePage showCosts={isAdmin} onNavigate={onNavigate} />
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
    case 'budget':
      return <BudgetPage />
    case 'purchase':
      return <PurchasePage />
    case 'expense':
      return <ExpensePage />
    case 'reports':
      return <ReportsPage />
    case 'settings':
      return <SettingsPage />
    default:
      return (
        <Card title="Modul Dalam Pengembangan">
          <p className="text-sm text-coffee-700">
            Modul ini akan dikembangkan pada fase berikutnya sesuai roadmap Notion.
          </p>
        </Card>
      )
  }
}

function MainLayout({ profile }: { profile: UserProfile }) {
  const defaultPage = defaultPageFor(profile.role)
  const [activePage, setActivePage] = useState<PageId>(defaultPage)

  const effectivePage = canAccess(profile.role, activePage)
    ? activePage
    : defaultPage

  const currentMeta = PAGES[effectivePage] || PAGES[defaultPage]

  function handleNavigate(page: PageId) {
    if (canAccess(profile.role, page)) {
      setActivePage(page)
      return
    }
    setActivePage(defaultPage)
  }

  return (
    <AppLayout
      activePage={effectivePage}
      onNavigate={handleNavigate}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
    >
      {renderPageContent(effectivePage, handleNavigate, profile.role === 'ADMIN')}
    </AppLayout>
  )
}

function App() {
  const { status, profile } = useAuth()

  return (
    <>
      <Toaster richColors position="top-right" />
      <OfflineNotice />
      {status === 'loading' ? (
        <AppLoading />
      ) : status === 'signedOut' || !profile ? (
        <LoginPage />
      ) : (
        <MainLayout profile={profile} />
      )}
    </>
  )
}

export default App
