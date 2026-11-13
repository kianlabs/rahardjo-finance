import { Menu, Calendar } from 'lucide-react'

interface HeaderProps {
  title: string
  onOpenSidebar: () => void
}

export function Header({ title, onOpenSidebar }: HeaderProps) {
  // Format tanggal dalam bahasa Indonesia
  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date())

  return (
    <header className="h-16 bg-cream-50 border-b border-cream-200 px-4 md:px-6 flex items-center justify-between shrink-0 sticky top-0 z-30 shadow-2xs">
      <div className="flex items-center gap-3">
        {/* Tombol Hamburger untuk Mobile & Tablet */}
        <button
          type="button"
          onClick={onOpenSidebar}
          className="p-2 rounded-lg text-coffee-800 hover:bg-cream-200/50 lg:hidden"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h2 className="text-base md:text-lg font-bold text-coffee-950 leading-tight">
            {title}
          </h2>
          <p className="text-[11px] text-coffee-700 hidden sm:block">
            Sistem Manajemen Keuangan & Stok
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Tanggal Aktif */}
        <div className="hidden md:flex items-center gap-2 text-xs text-coffee-700 bg-cream-100 px-3 py-1.5 rounded-md border border-cream-200">
          <Calendar className="w-3.5 h-3.5 text-coffee-600" />
          <span>{todayFormatted}</span>
        </div>

        {/* Badge Status Sistem */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-medium border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
          <span className="text-[11px]">Sistem Siap</span>
        </div>
      </div>
    </header>
  )
}

