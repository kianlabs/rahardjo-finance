import { X } from 'lucide-react'
import { BrandMark } from '../common/BrandMark'

interface SidebarHeaderProps {
  onClose?: () => void
}

export function SidebarHeader({ onClose }: SidebarHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-2 py-1 shrink-0">
      <div className="flex items-center gap-3">
        <BrandMark className="h-[30px] w-auto text-[#FFFDF8] shrink-0" />
        <div>
          <div className="text-[15px] font-bold tracking-[0.18em] text-[#FFFDF8] leading-tight">
            RAHARDJO
          </div>
          <div className="text-[10px] font-medium tracking-[0.35em] text-[#B9A592] leading-tight mt-0.5">
            COFFEE
          </div>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#E9DCCB] hover:text-[#FFFDF8] hover:bg-[#3A261C] lg:hidden cursor-pointer transition-colors"
          aria-label="Tutup menu navigasi"
        >
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  )
}
