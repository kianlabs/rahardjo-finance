import { useState } from 'react'
import {
  BarChart3,
  Calendar,
  ClipboardList,
  Database,
  FileText,
  Home,
  Package,
  Pencil,
  Percent,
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

// 1:1 with 1_beranda.html navigation definitions
const operationalNavItems: NavItemConfig[] = [
  { id: 'dashboard', label: 'Beranda', icon: Home },
  { id: 'warehouse', label: 'Gudang & Stok', icon: Package },
  { id: 'shift', label: 'Laporan Shift', icon: ClipboardList },
  { id: 'daily', label: 'Laporan Harian', icon: Calendar },
  { id: 'monthly', label: 'Rekap Bulanan', icon: BarChart3 },
  { id: 'master', label: 'Master Data', icon: Database },
]

const financeNavItems: NavItemConfig[] = [
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'purchase', label: 'Pembelian', icon: ShoppingCart },
  { id: 'expense', label: 'Pengeluaran', icon: Receipt },
  { id: 'hpp', label: 'HPP & Pemakaian', icon: Percent },
  { id: 'finance', label: 'Laba Rugi', icon: TrendingUp },
]

const systemNavItems: NavItemConfig[] = [
  { id: 'settings', label: 'Pengaturan & Backup', icon: Settings },
  { id: 'reports', label: 'Laporan', icon: FileText },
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
      <div className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#B9A592] px-3 pb-2 pt-1">
        {title}
      </div>
      <ul className="list-none m-0 p-0 flex flex-col gap-0.5">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = item.id === activePage
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className={`w-full flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] text-[14px] leading-normal whitespace-nowrap cursor-pointer transition-colors text-left ${
                  isActive
                    ? 'bg-[#4A3025] text-[#FFFDF8] font-semibold shadow-xs'
                    : 'text-[#E9DCCB] hover:bg-[#3A261C] hover:text-[#FFFDF8]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0 stroke-[1.8]" />
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function getRoleInitial(role: string, name?: string | null): string {
  if (role === 'ADMIN') return 'F'
  if (role === 'BARISTA') return 'B'
  if (name && name.trim().length > 0) return name.trim()[0].toUpperCase()
  return 'R'
}

export function Sidebar({ activePage, onNavigate, onClose }: SidebarProps) {
  const { profile } = useAuth()
  const [isEditNameOpen, setIsEditNameOpen] = useState(false)
  const [localName, setLocalName] = useState<string | null>(null)
  const role = profile?.role ?? 'BARISTA'
  const isAdmin = role === 'ADMIN'
  const roleName = isAdmin ? 'Finance / Owner' : 'Barista'
  const displayName = localName ?? profile?.fullName ?? roleName
  const roleInitial = getRoleInitial(role, displayName)

  function handleSelect(pageId: PageId) {
    onNavigate(pageId)
    if (onClose) onClose()
  }

  const visibleOps = operationalNavItems.filter((i) => canAccess(role, i.id))
  const visibleFin = isAdmin ? financeNavItems.filter((i) => canAccess(role, i.id)) : []
  const visibleSys = isAdmin ? systemNavItems.filter((i) => canAccess(role, i.id)) : []

  return (
    <aside className="w-[248px] h-full bg-[#2B1B14] text-[#E9DCCB] p-[24px_16px] flex flex-col gap-5 select-none text-[14px] leading-normal font-sans overflow-hidden">
      <SidebarHeader onClose={onClose} />

      {/* Navigation Sections */}
      <nav aria-label="Menu utama" className="flex-1 flex flex-col gap-4 overflow-y-auto pr-1 -mr-1 scrollbar-thin">
        <NavSection
          title="OPERASIONAL"
          items={visibleOps}
          activePage={activePage}
          onSelect={handleSelect}
        />

        {isAdmin && (
          <>
            <NavSection
              title="KEUANGAN"
              items={visibleFin}
              activePage={activePage}
              onSelect={handleSelect}
            />
            <NavSection
              title="SISTEM"
              items={visibleSys}
              activePage={activePage}
              onSelect={handleSelect}
            />
          </>
        )}
      </nav>

      {/* Profile Card & Action */}
      <div className="mt-auto flex flex-col gap-3 shrink-0">
        <div
          onClick={() => setIsEditNameOpen(true)}
          className="p-3 rounded-[12px] bg-[#3A261C] hover:bg-[#4A3025] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          title="Klik untuk ubah nama profil"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setIsEditNameOpen(true)
            }
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#E9DCCB] text-[#2B1B14] flex items-center justify-center font-semibold text-sm shrink-0 shadow-xs">
              {roleInitial}
            </div>
            <div className="min-w-0">
              <div className="text-[#FFFDF8] font-medium text-sm leading-tight truncate">
                {displayName}
              </div>
              <div className="text-[12px] text-[#B9A592] leading-tight truncate">
                {roleName}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setIsEditNameOpen(true)
            }}
            className="p-1.5 min-h-[32px] min-w-[32px] rounded-md text-[#B9A592] hover:text-[#FFFDF8] hover:bg-[#2B1B14] shrink-0 transition-colors cursor-pointer"
            aria-label="Ubah nama profil"
            title="Ubah nama profil"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>

        <SidebarFooter />
      </div>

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
