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

  // Close drawer if Escape is pressed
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
    <div className="min-h-screen bg-[#F6EFE4] text-[#2A1A12] font-sans flex">
      {/* 1. Desktop Sidebar (Fixed di kiri pada layar >= 1024px / lg) */}
      <div className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0 z-40">
        <Sidebar activePage={activePage} onNavigate={onNavigate} />
      </div>

      {/* 2. Mobile & Tablet Drawer (< 1024px) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop overlay gelap dengan efek blur halus */}
          <div
            className="fixed inset-0 bg-[#1A100B]/60 backdrop-blur-xs transition-opacity cursor-pointer"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel with 248px width matching desktop */}
          <div className="relative z-50 w-[248px] h-full shadow-2xl animate-in slide-in-from-left duration-200">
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
