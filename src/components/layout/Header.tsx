import { Menu, Calendar, LogOut, Bell } from 'lucide-react'
import { useAuth } from '../../lib/auth/useAuth'

interface HeaderProps {
  title: string
  subtitle?: string
  onOpenSidebar: () => void
}

function formatCurrentDate(): string {
  const now = new Date()
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now)
}

export function Header({ title, subtitle, onOpenSidebar }: HeaderProps) {
  const { profile, signOut } = useAuth()
  const role = profile?.role ?? 'BARISTA'
  const isAdmin = role === 'ADMIN'

  const greeting = isAdmin ? 'Halo, Admin' : 'Selamat Bekerja, Barista'
  const currentDateStr = formatCurrentDate()

  return (
    <header className="h-18 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 md:px-7 flex items-center justify-between shrink-0 sticky top-0 z-30 shadow-2xs">
      <div className="flex items-center gap-3 min-w-0">
        {/* Tombol Hamburger untuk Mobile & Tablet */}
        <button
          type="button"
          onClick={onOpenSidebar}
          className="p-2 rounded-xl text-stone-700 hover:bg-stone-100 lg:hidden cursor-pointer shrink-0 transition-colors"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-amber-800 bg-amber-50/90 px-2 py-0.5 rounded-md border border-amber-200/60 inline-flex items-center gap-1 shrink-0">
              {isAdmin ? '👑' : '☕'} {greeting}
            </span>
            <span className="text-stone-300 hidden sm:inline">/</span>
            <span className="text-stone-500 font-medium truncate hidden sm:inline">{title}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <h1 className="text-lg md:text-xl font-black text-stone-900 leading-tight truncate tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <span className="hidden xl:inline text-xs text-stone-400 font-normal">
                • {subtitle}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {/* Dynamic Current Date Indicator */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-200/90 bg-stone-50/80 text-xs font-semibold text-stone-700 shadow-2xs">
          <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span className="capitalize">{currentDateStr}</span>
        </div>

        {/* Bell Notification */}
        <button
          type="button"
          className="w-9 h-9 rounded-xl border border-stone-200/90 bg-white hover:bg-stone-50 flex items-center justify-center text-stone-600 relative shadow-2xs cursor-pointer transition-colors"
          aria-label="Notifikasi"
          title="Notifikasi operasional"
        >
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-amber-500 absolute top-2 right-2 border-2 border-white" />
        </button>

        {/* Quick Logout Button */}
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200/80 bg-red-50/60 hover:bg-red-100 text-red-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
          title="Keluar dari sistem"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Keluar</span>
        </button>
      </div>
    </header>
  )
}
