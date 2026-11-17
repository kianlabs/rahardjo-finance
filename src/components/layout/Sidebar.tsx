import { useState } from 'react'
import {
  Boxes,
  CalendarCheck,
  CalendarDays,
  Clock,
  Coffee,
  Edit2,
  FileText,
  LayoutDashboard,
  Package,
  PieChart,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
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

const operationalNavItems: NavItemConfig[] = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'shift', label: 'Input Shift', icon: Clock },
  { id: 'warehouse', label: 'Stok Gudang & Bar', icon: Package },
  { id: 'daily', label: 'Rekap Harian', icon: CalendarCheck },
  { id: 'monthly', label: 'Rekap Bulanan', icon: CalendarDays },
]

const managementNavItems: NavItemConfig[] = [
  { id: 'finance', label: 'Laba Rugi', icon: TrendingUp },
  { id: 'budget', label: 'Anggaran', icon: Wallet },
  { id: 'expense', label: 'Pengeluaran', icon: Receipt },
  { id: 'purchase', label: 'Pembelian', icon: ShoppingCart },
  { id: 'hpp', label: 'HPP & Pemakaian', icon: PieChart },
  { id: 'reports', label: 'Laporan', icon: FileText },
  { id: 'master', label: 'Master Data', icon: Boxes },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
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
      <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-amber-200/50 uppercase">
        {title}
      </div>
      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = item.id === activePage
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`group w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#382419] to-[#261710] text-amber-200 font-semibold shadow-xs border border-amber-700/40'
                  : 'text-stone-300 hover:bg-[#251A13] hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 transition-colors ${
                  isActive ? 'text-amber-400' : 'text-stone-400 group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">{item.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 ml-auto shadow-[0_0_6px_rgba(251,191,36,0.8)] shrink-0" />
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
  const displayName = localName ?? profile?.fullName ?? (isAdmin ? 'Admin Rahardjo' : 'Barista Rahardjo')

  const visibleOperational = operationalNavItems.filter((item) =>
    canAccess(role, item.id)
  )
  const visibleManagement = managementNavItems.filter((item) => {
    return canAccess(role, item.id)
  })

  function handleSelect(pageId: PageId) {
    onNavigate(pageId)
    if (onClose) onClose()
  }

  return (
    <aside className="w-64 h-full bg-[#1A120E] text-cream-50 flex flex-col border-r border-[#2C1F18] select-none text-xs">
      <SidebarHeader onClose={onClose} />

      {/* Prominent Active User Avatar & Role Badge */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <div className="p-2.5 rounded-xl bg-gradient-to-b from-[#2A1D16] to-[#20150F] border border-[#3E291F] shadow-inner">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-600 to-amber-900 border border-amber-400/50 flex items-center justify-center text-amber-100 font-bold text-xs shadow-xs">
                {getInitials(displayName)}
              </div>
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#20150F] absolute -bottom-0.5 -right-0.5"
                title="Aktif"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <div className="text-xs font-bold text-[#FDFBF7] truncate">
                  {displayName}
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditNameOpen(true)}
                  className="p-1 rounded text-stone-400 hover:text-amber-200 hover:bg-[#3E2B20]/60 transition-colors cursor-pointer shrink-0"
                  title="Ubah Nama Tampilan"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
              </div>
              <div className="mt-1">
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    <ShieldCheck className="w-3 h-3 text-amber-400" />
                    Owner / Admin
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    <Coffee className="w-3 h-3 text-emerald-400" />
                    Barista On-Duty
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 px-3 py-2 space-y-4 overflow-y-auto scrollbar-thin">
        <NavSection
          title="OPERASIONAL KEDAI"
          items={visibleOperational}
          activePage={activePage}
          onSelect={handleSelect}
        />
        <NavSection
          title="KEUANGAN & MANAJEMEN"
          items={visibleManagement}
          activePage={activePage}
          onSelect={handleSelect}
        />
      </nav>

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
