import type { StockStatus } from '../../types/warehouse'

interface WarehouseStatusTabsProps {
  activeStatus: 'all' | StockStatus
  onSelectStatus: (status: 'all' | StockStatus) => void
  counts: {
    all: number
    aman: number
    restock: number
    habis: number
  }
}

const STATUS_TABS = [
  { id: 'all' as const, label: 'Semua' },
  { id: 'aman' as const, label: 'Aman' },
  { id: 'restock' as const, label: 'Perlu Restock' },
  { id: 'habis' as const, label: 'Habis' },
]

export function WarehouseStatusTabs({
  activeStatus,
  onSelectStatus,
  counts,
}: WarehouseStatusTabsProps) {
  return (
    <div className="flex items-center gap-2 border-b border-neutral-200/80 pb-2 overflow-x-auto scrollbar-thin">
      {STATUS_TABS.map((tab) => {
        const isActive = activeStatus === tab.id
        const count = counts[tab.id]
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectStatus(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              isActive
                ? 'bg-coffee-900 text-white shadow-2xs font-semibold'
                : 'text-coffee-700 hover:text-coffee-950 hover:bg-neutral-100'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                isActive ? 'bg-coffee-950 text-cream-50' : 'bg-neutral-100/70 text-coffee-700'
              }`}
            >
              {count}
            </span>
          </button>
        )
      })}
    </div>
  )
}
