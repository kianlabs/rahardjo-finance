import { useState, useMemo } from 'react'
import type { StockStatus } from '../types/warehouse'
import { DUMMY_WAREHOUSE_ITEMS, DUMMY_STOCK_SUMMARY } from '../data/warehouseDummy'
import { WarehouseSummaryCards } from '../components/warehouse/WarehouseSummaryCards'
import { WarehouseFilterTabs } from '../components/warehouse/WarehouseFilterTabs'
import { WarehouseTable } from '../components/warehouse/WarehouseTable'
import { Info } from 'lucide-react'

export function WarehousePage() {
  // 1. State pencarian teks (pencarian nama / kode)
  const [searchQuery, setSearchQuery] = useState('')

  // 2. State filter tab status ('all' | 'aman' | 'restock' | 'habis')
  const [activeStatus, setActiveStatus] = useState<'all' | StockStatus>('all')

  // 3. State filter kategori dropdown
  const [selectedCategory, setSelectedCategory] = useState('all')

  // Ekstrak daftar kategori unik untuk dropdown
  const categories = useMemo(() => {
    return Array.from(new Set(DUMMY_WAREHOUSE_ITEMS.map((item) => item.category)))
  }, [])

  // Logika Filter Data Reaktif (Search + Status + Category)
  const filteredItems = useMemo(() => {
    return DUMMY_WAREHOUSE_ITEMS.filter((item) => {
      // Filter Status
      if (activeStatus !== 'all' && item.status !== activeStatus) {
        return false
      }

      // Filter Kategori
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false
      }

      // Filter Pencarian Teks (Case Insensitive)
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase()
        const matchName = item.name.toLowerCase().includes(query)
        const matchCode = item.code.toLowerCase().includes(query)
        if (!matchName && !matchCode) {
          return false
        }
      }

      return true
    })
  }, [searchQuery, activeStatus, selectedCategory])

  // Hitungan jumlah item per status untuk badge tab filter
  const counts = {
    all: DUMMY_STOCK_SUMMARY.totalItems,
    aman: DUMMY_STOCK_SUMMARY.safeCount,
    restock: DUMMY_STOCK_SUMMARY.needRestockCount,
    habis: DUMMY_STOCK_SUMMARY.outOfStockCount,
  }

  return (
    <div className="space-y-6 text-stone-900">
      {/* Disclaimer Banner: Mode Demo / Dummy Data */}
      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900">
        <Info className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          <strong>Simulasi UI Gudang:</strong> Data stok dan harga di bawah ini merupakan data dummy lokal untuk perancangan antarmuka (Siklus 4). Integrasi database dan mutasi stok riil akan dibangun pada fase inventaris berikutnya.
        </span>
      </div>

      {/* 1. Baris 4 Kartu Ringkasan Stok (Total Item, Total Nilai, Restock, Habis) */}
      <WarehouseSummaryCards summary={DUMMY_STOCK_SUMMARY} />

      {/* 2. Kontrol Pencarian, Filter Kategori, dan Tab Status */}
      <WarehouseFilterTabs
        activeStatus={activeStatus}
        onSelectStatus={setActiveStatus}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        categories={categories}
        counts={counts}
      />

      {/* 3. Tabel Inventaris Bahan Baku */}
      <WarehouseTable
        items={filteredItems}
        totalItemsCount={DUMMY_STOCK_SUMMARY.totalItems}
      />
    </div>
  )
}
