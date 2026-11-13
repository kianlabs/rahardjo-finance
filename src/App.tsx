import { useState } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { PAGES, type PageId } from './types/navigation'

// Import halaman modular dari folder src/pages/
import { DashboardPage } from './pages/DashboardPage'
import { WarehousePage } from './pages/WarehousePage'
import { DailyReportPage } from './pages/DailyReportPage'
import { ShiftPage } from './pages/ShiftPage'
import { MonthlyPage } from './pages/MonthlyPage'
import { FinancePage } from './pages/FinancePage'
import { SettingsPage } from './pages/SettingsPage'
import { Card } from './components/common/Card'

function App() {
  // State tunggal penentu halaman aktif
  const [activePage, setActivePage] = useState<PageId>('dashboard')

  // Ambil metadata judul & subjudul
  const currentMeta = PAGES[activePage] || PAGES.dashboard

  // Conditional Rendering
  function renderPageContent(page: PageId) {
    switch (page) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />
      case 'warehouse':
        return <WarehousePage />
      case 'daily':
        return <DailyReportPage />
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

  return (
    <AppLayout
      activePage={activePage}
      onNavigate={setActivePage}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
    >
      {renderPageContent(activePage)}
    </AppLayout>
  )
}

export default App
