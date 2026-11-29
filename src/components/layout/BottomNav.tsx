import { Menu } from 'lucide-react'
import { NavLink } from 'react-router'

import { PAGE_ICONS, PAGE_PATHS, pageLabel } from '@/app/navigation'
import { useSidebar } from '@/components/ui/sidebar'
import { canAccess, type UserRole } from '@/lib/auth/access'
import { cn } from '@/lib/utils'
import type { PageId } from '@/types/navigation'

const ADMIN_PRIMARY_ITEMS: PageId[] = ['dashboard', 'shift', 'warehouse', 'daily']
const BARISTA_PRIMARY_ITEMS: PageId[] = ['dashboard', 'shift', 'daily', 'monthly']

const SHORT_LABEL: Partial<Record<PageId, string>> = {
  shift: 'Shift',
  warehouse: 'Gudang',
  daily: 'Harian',
  monthly: 'Bulanan',
}

interface BottomNavProps {
  role: UserRole
  activePage: PageId
}

export function BottomNav({ role, activePage }: BottomNavProps) {
  const { toggleSidebar } = useSidebar()
  const sourceItems = role === 'BARISTA' ? BARISTA_PRIMARY_ITEMS : ADMIN_PRIMARY_ITEMS
  const items = sourceItems.filter((id) => canAccess(role, id))
  const itemClass = 'flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-medium'

  return (
    <nav
      aria-label="Navigasi cepat"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-2 pt-0.5 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-background/85 lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl gap-1">
        {items.map((id) => {
          const Icon = PAGE_ICONS[id]
          const isActive = id === activePage
          return (
            <li key={id} className="flex flex-1">
              <NavLink
                to={PAGE_PATHS[id]}
                aria-current={isActive ? 'page' : undefined}
                className={cn(itemClass, isActive ? 'text-foreground' : 'text-muted-foreground')}
              >
                <span className={cn('flex h-7 w-14 items-center justify-center rounded-full', isActive && 'bg-muted')}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                {SHORT_LABEL[id] ?? pageLabel(id)}
              </NavLink>
            </li>
          )
        })}
        <li className="flex flex-1">
          <button type="button" onClick={toggleSidebar} className={cn(itemClass, 'text-muted-foreground')}>
            <span className="flex h-7 w-14 items-center justify-center rounded-full">
              <Menu className="size-5" aria-hidden="true" />
            </span>
            Menu
          </button>
        </li>
      </ul>
    </nav>
  )
}
