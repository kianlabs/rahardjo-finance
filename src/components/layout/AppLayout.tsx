import { useState, useEffect, type ReactNode } from 'react'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import type { PageId } from '../../types/navigation'

interface AppLayoutProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
  title: string
  subtitle?: string
  children: ReactNode
}

export function AppLayout({
  activePage,
  onNavigate,
  title,
  subtitle,
  children,
}: AppLayoutProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  // Tutup drawer jika tombol Escape ditekan
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && isMobileOpen) {
        setIsMobileOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMobileOpen])

  return (
    <div className="min-h-screen bg-cream-100 flex text-coffee-950 font-sans">
      {/* 1. Desktop Sidebar (Fixed di kiri pada layar >= 1024px / lg) */}
      <div className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 z-40">
        <Sidebar activePage={activePage} onNavigate={onNavigate} />
      </div>

      {/* 2. Mobile & Tablet Drawer (< 1024px) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop overlay gelap dengan efek blur halus */}
          <div
            className="fixed inset-0 bg-coffee-950/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div className="relative z-50 flex-1 max-w-xs w-full shadow-2xl">
            <Sidebar
              activePage={activePage}
              onNavigate={onNavigate}
              onClose={() => setIsMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* 3. Main Column (Header + Dynamic Page Content) */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <Header
          title={title}
          subtitle={subtitle}
          onOpenSidebar={() => setIsMobileOpen(true)}
        />

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
