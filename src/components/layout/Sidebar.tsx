import {
  LayoutDashboard,
  CalendarDays,
  Wallet,
  TrendingUp,
  Receipt,
  PieChart,
  FileText,
  Settings,
  Package,
  CalendarCheck,
  Clock,
  X,
  ChevronRight,
  User,
  type LucideIcon,
} from 'lucide-react'
import type { PageId } from '../../types/navigation'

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
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'monthly', label: 'Rekap Bulanan', icon: CalendarDays },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'finance', label: 'Laba Rugi', icon: TrendingUp },
  { id: 'expense', label: 'Pengeluaran', icon: Receipt },
  { id: 'hpp', label: 'HPP & Pemakaian', icon: PieChart },
  { id: 'reports', label: 'Laporan', icon: FileText },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
]

const operationalNavItems: NavItemConfig[] = [
  { id: 'warehouse', label: 'Gudang & Stok', icon: Package },
  { id: 'daily', label: 'Laporan Harian', icon: CalendarCheck },
  { id: 'shift', label: 'Laporan Shift', icon: Clock },
]

export function Sidebar({ activePage, onNavigate, onClose }: SidebarProps) {
  function handleSelect(pageId: PageId) {
    onNavigate(pageId)
    if (onClose) {
      onClose()
    }
  }

  return (
    <aside className="w-64 h-full bg-[#1A120E] text-cream-50 flex flex-col border-r border-[#2C1F18] select-none text-xs">
      {/* Brand Header dengan Logo Monogram 'R' Persis Mockup */}
      <div className="h-18 px-5 flex items-center justify-between border-b border-[#2C1F18]/80">
        <div className="flex items-center gap-3">
          {/* Monogram 'R' Stylized */}
          <div className="w-8 h-8 rounded-lg bg-[#271B14] border border-[#3E2B20] flex items-center justify-center text-amber-200 shadow-inner">
            <svg
              className="w-5 h-5 fill-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M7 4h6.5a4.5 4.5 0 0 1 3.18 7.68L20 20h-3.2l-3.08-7.7H9.5V20H7V4zm2.5 2.5v5.8h4a2.9 2.9 0 0 0 0-5.8h-4z" />
            </svg>
          </div>
          <div>
            <div className="text-sm font-black tracking-widest text-[#FBF8F4] uppercase font-sans">
              Rahardjo
            </div>
            <div className="text-[10px] font-medium tracking-[0.22em] text-stone-400 uppercase">
              Coffee
            </div>
          </div>
        </div>

        {/* Close button for Mobile/Tablet drawer */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-white hover:bg-[#2C1F18] lg:hidden cursor-pointer"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto scrollbar-thin">
        {/* Seksi 1: MAIN DASHBOARD */}
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
            Main Dashboard
          </div>
          <div className="space-y-0.5">
            {mainNavItems.map((item) => {
              const Icon = item.icon
              const isActive = item.id === activePage
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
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

        {/* Seksi 2: OPERATIONAL DASHBOARD */}
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
            Operational Dashboard
          </div>
          <div className="space-y-0.5">
            {operationalNavItems.map((item) => {
              const Icon = item.icon
              const isActive = item.id === activePage
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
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
      </nav>

      {/* Footer Profile Card Persis Mockup */}
      <div className="p-3 border-t border-[#2C1F18]/80 bg-[#160F0C]">
        <div className="flex items-center justify-between p-2 rounded-xl bg-[#241913] border border-[#38261B]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[#3B291E] border border-[#523A2B] flex items-center justify-center text-amber-200 shrink-0">
              <User className="w-3.5 h-3.5" />
            </div>
            <div className="truncate">
              <div className="text-xs font-semibold text-[#F7F3EE] truncate leading-tight">
                Finance
              </div>
              <div className="text-[10px] text-stone-400 font-medium">
                Admin
              </div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
        </div>
      </div>
    </aside>
  )
}
