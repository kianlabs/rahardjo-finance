import { useState } from 'react'

import { AppLayout } from './components/layout/AppLayout'
import { AppLoading } from './components/common/AppLoading'
import { Card } from './components/common/Card'
import { canAccess, defaultPageFor } from './lib/auth/access'
import { useAuth } from './lib/auth/useAuth'
import type { UserProfile } from './lib/auth/types'
import { DailyReportPage } from './pages/DailyReportPage'
import { DashboardPage } from './pages/DashboardPage'
import { FinancePage } from './pages/FinancePage'
import { LoginPage } from './pages/LoginPage'
import { MonthlyPage } from './pages/MonthlyPage'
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
      return <DashboardPage onNavigate={onNavigate} />
    case 'warehouse':
      return <WarehousePage showCosts={isAdmin} />
    case 'daily':
      return <DailyReportPage showRevenue={isAdmin} />
    case 'shift':
      return <ShiftPage />
    case 'monthly':
    case 'hpp':
      return <MonthlyPage />
    case 'finance':
    case 'budget':
    case 'expense':
    case 'reports':
      return <FinancePage />
    case 'settings':
      return <SettingsPage />
    default:
      return (
        <Card title="Modul Dalam Pengembangan">
          <p className="text-sm text-stone-600">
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

  if (status === 'loading') {
    return <AppLoading />
  }

  if (status === 'signedOut' || !profile) {
    return <LoginPage />
  }

  return <MainLayout profile={profile} />
}

export default App
