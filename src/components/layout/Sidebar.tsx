import {
  Coffee,
  LayoutDashboard,
  Package,
  ClipboardList,
  CalendarDays,
  TrendingUp,
  Settings,
  X,
  ShieldAlert
} from 'lucide-react'

interface SidebarProps {
  onClose?: () => void
}

const navItems = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard, isActive: true },
  { id: 'warehouse', label: 'Gudang & Stok', icon: Package, isActive: false },
  { id: 'shift', label: 'Laporan Shift', icon: ClipboardList, isActive: false },
  { id: 'monthly', label: 'Rekap Bulanan', icon: CalendarDays, isActive: false },
  { id: 'finance', label: 'Laba & Rugi', icon: TrendingUp, isActive: false },
  { id: 'settings', label: 'Pengaturan', icon: Settings, isActive: false },
]

export function Sidebar({ onClose }: SidebarProps) {
  return (
    <aside className="w-64 h-full bg-coffee-950 text-cream-50 flex flex-col border-r border-coffee-800 select-none">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-coffee-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-coffee-900 border border-coffee-700 flex items-center justify-center text-amber-400">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-cream-50 leading-tight">Rahardjo Coffee</h1>
            <p className="text-[10px] text-coffee-600 font-medium tracking-wider uppercase">Finance & Inventory</p>
          </div>
        </div>

        {/* Close button for Mobile/Tablet drawer */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-coffee-600 hover:text-cream-50 hover:bg-coffee-900 lg:hidden"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-coffee-600 uppercase">
          Menu Utama
        </div>
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-left ${
                item.isActive
                  ? 'bg-coffee-900 text-cream-50 font-medium shadow-xs border border-coffee-800'
                  : 'text-cream-200/70 hover:bg-coffee-900/50 hover:text-cream-50'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${item.isActive ? 'text-amber-400' : 'text-coffee-600'}`} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Role Badge - DEMO SIMULATION ONLY (Strictly labeled) */}
      <div className="p-4 border-t border-coffee-800 bg-coffee-950/60">
        <div className="p-3 rounded-lg bg-coffee-900/80 border border-coffee-800 text-xs">
          <div className="flex items-center gap-1.5 text-amber-400 font-medium mb-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="text-[10px] uppercase tracking-wider">Simulasi Demo</span>
          </div>
          <div className="text-cream-100 font-medium">Peran: BARISTA</div>
          <p className="text-[10px] text-coffee-600 mt-0.5 leading-snug">
            Tampilan navigasi statis. Autentikasi riil belum terpasang.
          </p>
        </div>
      </div>
    </aside>
  )
}

