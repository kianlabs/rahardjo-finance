import { useState, type ReactNode } from 'react'

import { useDensity } from '@/app/density'
import { DensityProvider } from '@/app/DensityProvider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import type { UserRole } from '@/lib/auth/access'
import { cn } from '@/lib/utils'
import type { PageId } from '@/types/navigation'
import { AppSidebar } from './AppSidebar'
import { BottomNav } from './BottomNav'
import { CommandMenu } from './CommandMenu'
import { Header } from './Header'

interface AppLayoutProps {
  role: UserRole
  activePage: PageId
  title: string
  subtitle?: string
  children: ReactNode
}

// Laptops keep the sidebar open; touch devices start with the icon rail below 1280px.
function initialSidebarOpen(isTouch: boolean): boolean {
  if (!isTouch) return true
  return window.matchMedia('(min-width: 1280px)').matches
}

function LayoutShell({ role, activePage, title, subtitle, children }: AppLayoutProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const isTouch = useDensity() === 'touch'
  const roleLabel = role === 'ADMIN' ? 'Finance / Owner' : 'Barista'

  return (
    <SidebarProvider defaultOpen={initialSidebarOpen(isTouch)}>
      <AppSidebar role={role} activePage={activePage} />
      <SidebarInset className="min-w-0 overflow-x-clip">
        <Header
          title={title}
          subtitle={subtitle}
          roleLabel={roleLabel}
          onOpenSearch={() => setIsSearchOpen(true)}
        />
        <div
          className={cn(
            'mx-auto w-full flex-1 space-y-4 p-3 sm:p-4 md:space-y-6 md:p-6',
            isTouch ? 'max-w-7xl pb-20 lg:pb-6' : 'max-w-[1600px] xl:px-8',
          )}
        >
          {children}
        </div>
      </SidebarInset>
      {isTouch && <BottomNav role={role} activePage={activePage} />}
      <CommandMenu role={role} open={isSearchOpen} onOpenChange={setIsSearchOpen} />
    </SidebarProvider>
  )
}

export function AppLayout(props: AppLayoutProps) {
  return (
    <DensityProvider role={props.role}>
      <LayoutShell {...props} />
    </DensityProvider>
  )
}
