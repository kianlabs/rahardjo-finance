import { useState } from 'react'
import {
  Boxes,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  LayoutDashboard,
  Package,
  PieChart,
  Receipt,
  Settings,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { canAccess } from '../../lib/auth/access'
import { useAuth } from '../../lib/auth/useAuth'
import type { PageId } from '../../types/navigation'
import { EditNameModal } from '../auth/EditNameModal'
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

// Exactly ordered as in Notion Reference & Mockup Baseline
const adminMainDashboardItems: NavItemConfig[] = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'monthly', label: 'Rekap Bulanan', icon: CalendarDays },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'finance', label: 'Laba Rugi', icon: TrendingUp },
  { id: 'expense', label: 'Pengeluaran', icon: Receipt },
  { id: 'hpp', label: 'HPP & Pemakaian', icon: PieChart },
  { id: 'reports', label: 'Laporan', icon: FileText },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
]

const adminOperationalItems: NavItemConfig[] = [
  { id: 'warehouse', label: 'Gudang & Stok', icon: Package },
  { id: 'daily', label: 'Laporan Harian', icon: CalendarCheck },
  { id: 'shift', label: 'Laporan Shift', icon: Clock },
  { id: 'master', label: 'Master Data', icon: Boxes },
]

const baristaOperationalItems: NavItemConfig[] = [
  { id: 'dashboard', label: 'Beranda Operasional', icon: LayoutDashboard },
  { id: 'warehouse', label: 'Gudang & Stok', icon: Package },
  { id: 'daily', label: 'Laporan Harian', icon: CalendarCheck },
  { id: 'shift', label: 'Laporan Shift', icon: Clock },
  { id: 'monthly', label: 'Rekap Bulanan', icon: CalendarDays },
  { id: 'master', label: 'Master Data', icon: Boxes },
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
    <div className="space-y-1">
      <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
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
              className={`group w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                isActive
                  ? 'bg-[#38261C] text-[#FAF5EF] font-semibold border border-amber-800/40 shadow-xs'
                  : 'text-stone-300 hover:bg-[#251A13] hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 transition-colors ${
                  isActive ? 'text-amber-400' : 'text-stone-400 group-hover:text-stone-200'
                }`}
              />
              <span className="truncate">{item.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 ml-auto shrink-0 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function getInitials(name?: string | null): string {
  if (!name) return 'RC'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export function Sidebar({ activePage, onNavigate, onClose }: SidebarProps) {
  const { profile } = useAuth()
  const [isEditNameOpen, setIsEditNameOpen] = useState(false)
  const [localName, setLocalName] = useState<string | null>(null)
  const role = profile?.role ?? 'BARISTA'
  const isAdmin = role === 'ADMIN'
  const displayName = localName ?? profile?.fullName ?? (isAdmin ? 'Finance' : 'Barista')

  function handleSelect(pageId: PageId) {
    onNavigate(pageId)
    if (onClose) onClose()
  }

  return (
    <aside className="w-64 h-full bg-[#1A120E] text-[#FDFBF7] flex flex-col border-r border-[#2C1F18] select-none text-xs">
      <SidebarHeader onClose={onClose} />

      {/* Navigation Sections */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto scrollbar-thin">
        {isAdmin ? (
          <>
            <NavSection
              title="MAIN DASHBOARD"
              items={adminMainDashboardItems.filter((i) => canAccess(role, i.id))}
              activePage={activePage}
              onSelect={handleSelect}
            />
            <NavSection
              title="OPERATIONAL DASHBOARD"
              items={adminOperationalItems.filter((i) => canAccess(role, i.id))}
              activePage={activePage}
              onSelect={handleSelect}
            />
          </>
        ) : (
          <NavSection
            title="OPERATIONAL DASHBOARD"
            items={baristaOperationalItems.filter((i) => canAccess(role, i.id))}
            activePage={activePage}
            onSelect={handleSelect}
          />
        )}
      </nav>

      {/* Bottom Profile Card matching mockup baseline */}
      <div className="px-3 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => setIsEditNameOpen(true)}
          className="w-full p-2.5 rounded-xl bg-[#251A13] hover:bg-[#2C1E17] border border-[#3A281E] flex items-center gap-3 transition-colors text-left cursor-pointer group"
          title="Klik untuk ubah nama profil"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-700 to-amber-950 border border-amber-500/40 flex items-center justify-center text-amber-100 font-bold text-xs shrink-0 shadow-xs">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-stone-100 truncate group-hover:text-amber-200">
              {displayName}
            </div>
            <div className="text-[10px] text-stone-400 capitalize">
              {isAdmin ? 'Admin' : 'Barista'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 shrink-0 transition-colors" />
        </button>
      </div>

      <SidebarFooter />

      {profile && (
        <EditNameModal
          isOpen={isEditNameOpen}
          onClose={() => setIsEditNameOpen(false)}
          currentName={displayName}
          userId={profile.id}
          onNameUpdated={(newName) => setLocalName(newName)}
        />
      )}
    </aside>
  )
}
