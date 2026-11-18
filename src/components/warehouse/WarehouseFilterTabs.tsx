import { ArrowRightLeft, Filter, Search } from 'lucide-react'

import { WarehouseStatusTabs } from './WarehouseStatusTabs'
import type { StockStatus } from '../../types/warehouse'

interface WarehouseFilterTabsProps {
  activeStatus: 'all' | StockStatus
  onSelectStatus: (status: 'all' | StockStatus) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  selectedCategory: string
  onCategoryChange: (category: string) => void
  categories: string[]
  counts: {
    all: number
    aman: number
    restock: number
    habis: number
  }
  onOpenTransfer: () => void
}

export function WarehouseFilterTabs({
  activeStatus,
  onSelectStatus,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categories,
  counts,
  onOpenTransfer,
}: WarehouseFilterTabsProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-coffee-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari item / kode bahan..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-neutral-200 rounded-lg text-xs placeholder:text-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-800 text-coffee-950 shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 text-coffee-600 absolute left-2.5 pointer-events-none" />
            <select
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="pl-8 pr-6 py-2 bg-white border border-neutral-200 rounded-lg text-xs text-coffee-800 font-medium focus:outline-none focus:ring-1 focus:ring-coffee-800 shadow-2xs cursor-pointer appearance-none"
            >
              <option value="all">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenTransfer}
            className="flex items-center gap-1.5 px-3 py-2 bg-coffee-950 hover:bg-coffee-900 text-cream-50 rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Ambil ke Bar</span>
          </button>
        </div>
      </div>

      <WarehouseStatusTabs
        activeStatus={activeStatus}
        onSelectStatus={onSelectStatus}
        counts={counts}
      />
    </div>
  )
}
