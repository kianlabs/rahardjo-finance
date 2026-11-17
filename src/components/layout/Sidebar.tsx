import {
  Boxes,
  CalendarCheck,
  CalendarDays,
  Clock,
  FileText,
  LayoutDashboard,
  Package,
  PieChart,
  Receipt,
  Settings,
  ShoppingCart,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { canAccess } from '../../lib/auth/access'
import { useAuth } from '../../lib/auth/useAuth'
import type { PageId } from '../../types/navigation'
import { SidebarFooter } from './SidebarFooter'
import { SidebarHeader } from './SidebarHeader'

interface SidebarProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
  onClose?: () => void
}

interface NavItemConfig {
  id: PageId
  label: string
  icon: LucideIcon
}

const mainNavItems: NavItemConfig[] = [
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'purchase', label: 'Pembelian', icon: ShoppingCart },
  { id: 'finance', label: 'Laba Rugi', icon: TrendingUp },
  { id: 'expense', label: 'Pengeluaran', icon: Receipt },
  { id: 'hpp', label: 'HPP & Pemakaian', icon: PieChart },
  { id: 'reports', label: 'Laporan', icon: FileText },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
]

const operationalNavItems: NavItemConfig[] = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'master', label: 'Master Data', icon: Boxes },
  { id: 'warehouse', label: 'Gudang & Stok', icon: Package },
  { id: 'shift', label: 'Laporan Shift', icon: Clock },
  { id: 'daily', label: 'Laporan Harian', icon: CalendarCheck },
  { id: 'monthly', label: 'Rekap Bulanan', icon: CalendarDays },
]

interface NavSectionProps {
  title: string
  items: NavItemConfig[]
  activePage: PageId
  onSelect: (pageId: PageId) => void
}

function NavSection({ title, items, activePage, onSelect }: NavSectionProps) {
  if (items.length === 0) return null

  return (
    <div>
      <div className="px-3 pb-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
        {title}
      </div>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = item.id === activePage
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition-all text-left cursor-pointer ${
                isActive
                  ? 'bg-[#2E2017] text-white font-semibold shadow-xs border border-[#443024]'
                  : 'text-stone-300 hover:bg-[#251A13] hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-amber-400' : 'text-stone-400'
                }`}
              />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Sidebar({ activePage, onNavigate, onClose }: SidebarProps) {
  const { profile } = useAuth()
  const role = profile?.role ?? 'BARISTA'

  const visibleMain = mainNavItems.filter((item) => canAccess(role, item.id))
  const visibleOperational = operationalNavItems.filter((item) =>
    canAccess(role, item.id)
  )

  function handleSelect(pageId: PageId) {
    onNavigate(pageId)
    if (onClose) onClose()
  }

  return (
    <aside className="w-64 h-full bg-[#1A120E] text-cream-50 flex flex-col border-r border-[#2C1F18] select-none text-xs">
      <SidebarHeader onClose={onClose} />
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto scrollbar-thin">
        <NavSection
          title="Main Dashboard"
          items={visibleMain}
          activePage={activePage}
          onSelect={handleSelect}
        />
        <NavSection
          title="Operational Dashboard"
          items={visibleOperational}
          activePage={activePage}
          onSelect={handleSelect}
        />
      </nav>
      <SidebarFooter />
    </aside>
  )
}
