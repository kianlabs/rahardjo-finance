import { X } from 'lucide-react'

interface SidebarHeaderProps {
  onClose?: () => void
}

export function SidebarHeader({ onClose }: SidebarHeaderProps) {
  return (
    <div className="h-18 px-5 flex items-center justify-between border-b border-[#2C1F18]/80 shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#271B14] border border-[#3E2B20] flex items-center justify-center text-amber-200 shadow-inner">
          <svg
            className="w-5 h-5 fill-current"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M7 4h6.5a4.5 4.5 0 0 1 3.18 7.68L20 20h-3.2l-3.08-7.7H9.5V20H7V4zm2.5 2.5v5.8h4a2.9 2.9 0 0 0 0-5.8h-4z" />
          </svg>
        </div>
        <div>
          <div className="text-sm font-black tracking-widest text-[#FBF8F4] uppercase font-sans">
            Rahardjo
          </div>
          <div className="text-[10px] font-medium tracking-[0.22em] text-stone-400 uppercase">
            Coffee
          </div>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-stone-400 hover:text-white hover:bg-[#2C1F18] lg:hidden cursor-pointer"
          aria-label="Tutup menu navigasi"
        >
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  )
}
