import { Menu, Calendar, LogOut } from 'lucide-react'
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
    month: 'long',
    year: 'numeric',
  }).format(now)
}

export function Header({ title, subtitle, onOpenSidebar }: HeaderProps) {
  const { profile, signOut } = useAuth()
  const role = profile?.role ?? 'BARISTA'
  const isAdmin = role === 'ADMIN'

  const roleGreeting = isAdmin ? 'Finance / Owner' : 'Barista'
  const currentDateStr = formatCurrentDate()

  return (
    <header className="bg-[#FFFDF8] border-b border-[#F0E6D6] px-4 sm:px-6 md:px-8 py-4 shrink-0 sticky top-0 z-30 shadow-[0_1px_3px_rgba(43,27,20,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Mobile trigger & Page Info */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="p-2.5 min-h-[44px] min-w-[44px] rounded-xl text-[#2A1A12] hover:bg-[#F6EFE4] lg:hidden cursor-pointer shrink-0 transition-colors flex items-center justify-center border border-[#F0E6D6]"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5 stroke-[2]" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F6EFE4] text-[#6D503F] border border-[#F0E6D6]">
                <span>{isAdmin ? '👑' : '☕'}</span>
                <span>{roleGreeting}</span>
              </span>
            </div>
            <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#2A1A12] leading-tight truncate">
              {title}
            </h1>
            <p className="text-xs md:text-sm text-[#6D503F] mt-1 flex flex-wrap items-center gap-1.5 truncate">
              <span>{currentDateStr}</span>
              {subtitle && (
                <>
                  <span className="text-[#8A7766]">·</span>
                  <span className="truncate">{subtitle}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Right: Date Badge & Action Buttons */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl border border-[#F0E6D6] bg-[#F6EFE4] text-xs font-medium text-[#2A1A12]">
            <Calendar className="w-4 h-4 text-[#B07335] shrink-0" />
            <span className="capitalize">{currentDateStr}</span>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl border border-[#F0E6D6] hover:border-[#F9DDD8] bg-[#FFFDF8] hover:bg-[#F9DDD8]/50 text-[#8F2A1E] text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
            title="Keluar dari sistem"
            aria-label="Keluar dari sistem"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  )
}
