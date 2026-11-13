export type StockStatus = 'aman' | 'restock' | 'habis'

export type ItemCategory = 'Biji Kopi' | 'Dairy & Susu' | 'Pemanis & Sirup' | 'Bubuk & Perasa' | 'Kemasan & Bar'

export interface WarehouseItem {
  id: string
  code: string
  name: string
  category: ItemCategory
  unit: string
  currentStock: number
  minStock: number
  status: StockStatus
  pricePerUnit: number
  totalValue: number
  expiryDate?: string
}

export interface StockSummary {
  totalItems: number
  totalStockValue: number
  needRestockCount: number
  outOfStockCount: number
  safeCount: number
}

