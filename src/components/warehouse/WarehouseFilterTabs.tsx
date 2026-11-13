import { Search, Plus, Filter } from 'lucide-react'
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
}: WarehouseFilterTabsProps) {
  const tabs = [
    { id: 'all' as const, label: 'Semua', count: counts.all },
    { id: 'aman' as const, label: 'Aman', count: counts.aman },
    { id: 'restock' as const, label: 'Perlu Restock', count: counts.restock },
    { id: 'habis' as const, label: 'Habis', count: counts.habis },
  ]

  return (
    <div className="space-y-4">
      {/* Baris Atas: Search Bar + Filter Kategori + Tombol Tambah Item */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input dengan Ikon Kaca Pembesar */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari item / kode bahan..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-stone-200 rounded-lg text-xs placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-coffee-800 text-stone-900 shadow-2xs"
          />
        </div>

        {/* Dropdown Kategori & Tombol Tambah */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 pointer-events-none" />
            <select
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="pl-8 pr-6 py-2 bg-white border border-stone-200 rounded-lg text-xs text-stone-700 font-medium focus:outline-none focus:ring-1 focus:ring-coffee-800 shadow-2xs cursor-pointer appearance-none"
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
            onClick={() => alert('Mode Demo: Tambah item akan dihubungkan ke form Master Data di fase berikutnya.')}
            className="flex items-center gap-1.5 px-3 py-2 bg-coffee-950 hover:bg-coffee-900 text-cream-50 rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Item</span>
          </button>
        </div>
      </div>

      {/* Baris Bawah: Tabs Filter Status (Semua, Aman, Perlu Restock, Habis) */}
      <div className="flex items-center gap-2 border-b border-stone-200/80 pb-2 overflow-x-auto scrollbar-thin">
        {tabs.map((tab) => {
          const isActive = activeStatus === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectStatus(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-coffee-900 text-white shadow-2xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive
                    ? 'bg-coffee-950 text-amber-300'
                    : 'bg-stone-200/70 text-stone-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

