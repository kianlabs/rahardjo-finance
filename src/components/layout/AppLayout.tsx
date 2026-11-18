import { useState, type ReactNode } from 'react'

import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import type { UserRole } from '@/lib/auth/access'
import type { PageId } from '@/types/navigation'
import { AppSidebar } from './AppSidebar'
import { CommandMenu } from './CommandMenu'
import { Header } from './Header'

interface AppLayoutProps {
  role: UserRole
  activePage: PageId
  title: string
  subtitle?: string
  children: ReactNode
}

export function AppLayout({ role, activePage, title, subtitle, children }: AppLayoutProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const roleLabel = role === 'ADMIN' ? 'Finance / Owner' : 'Barista'

  return (
    <SidebarProvider>
      <AppSidebar role={role} activePage={activePage} />
      <SidebarInset className="min-w-0">
        <Header
          title={title}
          subtitle={subtitle}
          roleLabel={roleLabel}
          onOpenSearch={() => setIsSearchOpen(true)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 md:p-6">
          {children}
        </main>
      </SidebarInset>
      <CommandMenu role={role} open={isSearchOpen} onOpenChange={setIsSearchOpen} />
    </SidebarProvider>
  )
}
