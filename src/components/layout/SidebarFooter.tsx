import { LogOut } from 'lucide-react'

import { useAuth } from '../../lib/auth/useAuth'

export function SidebarFooter() {
  const { signOut } = useAuth()

  return (
    <div className="p-3 border-t border-[#2C1F18]/80 bg-[#140D0A] shrink-0">
      <div className="flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex items-center gap-2 text-[11px] text-stone-400">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-medium text-stone-300">Sistem Terhubung</span>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-red-300 hover:bg-red-950/40 border border-transparent hover:border-red-900/40 transition-colors text-xs font-medium cursor-pointer"
          title="Keluar dari sesi"
          aria-label="Keluar dari sistem"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  )
}
