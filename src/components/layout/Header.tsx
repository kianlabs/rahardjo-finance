import { Menu, Calendar, ChevronDown, Bell } from 'lucide-react'

interface HeaderProps {
  title: string
  subtitle?: string
  onOpenSidebar: () => void
}

export function Header({ title, subtitle, onOpenSidebar }: HeaderProps) {
  return (
    <header className="h-18 bg-white border-b border-stone-200/80 px-4 md:px-7 flex items-center justify-between shrink-0 sticky top-0 z-30 shadow-2xs">
      <div className="flex items-center gap-3">
        {/* Tombol Hamburger untuk Mobile & Tablet */}
        <button
          type="button"
          onClick={onOpenSidebar}
          className="p-2 rounded-lg text-stone-700 hover:bg-stone-100 lg:hidden cursor-pointer"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-stone-500 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Date Selector Pill (November 2026) persis Mockup */}
        <button
          type="button"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 shadow-2xs cursor-pointer transition-colors"
        >
          <Calendar className="w-3.5 h-3.5 text-stone-500" />
          <span>November 2026</span>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
        </button>

        {/* Bell Notification dengan Red Dot */}
        <button
          type="button"
          className="w-8.5 h-8.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 flex items-center justify-center text-stone-600 relative shadow-2xs cursor-pointer transition-colors"
          aria-label="Notifikasi"
        >
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-red-500 absolute top-2 right-2 border-2 border-white"></span>
        </button>
      </div>
    </header>
  )
}
