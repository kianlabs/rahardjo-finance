import { Coffee, X } from 'lucide-react'

interface SidebarHeaderProps {
  onClose?: () => void
}

export function SidebarHeader({ onClose }: SidebarHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-2 py-1 shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-[12px] bg-[#B07335] flex items-center justify-center shrink-0 shadow-sm">
          <Coffee className="w-[22px] h-[22px] text-[#FFFDF8] stroke-[1.8]" />
        </div>
        <div>
          <div className="font-serif text-[18px] font-semibold text-[#FFFDF8] leading-tight">
            Rahardjo Coffee
          </div>
          <div className="text-[12px] text-[#B9A592] leading-tight">
            Finance &amp; Inventory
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
