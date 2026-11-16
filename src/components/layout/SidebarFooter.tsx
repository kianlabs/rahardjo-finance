import { LogOut, User } from 'lucide-react'

import { useAuth } from '../../lib/auth/useAuth'

export function SidebarFooter() {
  const { profile, signOut } = useAuth()

  return (
    <div className="p-3 border-t border-[#2C1F18]/80 bg-[#160F0C] shrink-0">
      <div className="flex items-center justify-between p-2 rounded-xl bg-[#241913] border border-[#38261B] gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-full bg-[#3B291E] border border-[#523A2B] flex items-center justify-center text-amber-200 shrink-0">
            <User className="w-3.5 h-3.5" />
          </div>
          <div className="truncate min-w-0">
            <div className="text-xs font-semibold text-[#F7F3EE] truncate leading-tight">
              {profile?.fullName ?? 'Staf'}
            </div>
            <div className="text-[10px] text-stone-400 font-medium tracking-wide">
              {profile?.role ?? ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut()}
          className="p-1.5 rounded-lg text-stone-400 hover:text-red-400 hover:bg-[#342117] transition-colors cursor-pointer shrink-0"
          title="Keluar"
          aria-label="Keluar dari sistem"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
