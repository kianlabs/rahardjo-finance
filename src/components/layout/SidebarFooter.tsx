import { LogOut } from 'lucide-react'
import { useAuth } from '../../lib/auth/useAuth'

export function SidebarFooter() {
  const { signOut } = useAuth()

  return (
    <div className="pt-2 border-t border-[#3A261C] shrink-0">
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <div className="flex items-center gap-2 text-[11px] text-[#B9A592]">
          <span className="w-2 h-2 rounded-full bg-[#285A33] animate-pulse" />
          <span className="font-medium text-[#E9DCCB]">Sistem Online</span>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-[#E9DCCB] hover:text-[#F9DDD8] hover:bg-[#8F2A1E]/30 transition-colors text-xs font-medium cursor-pointer"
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
