export type StockStatus = 'aman' | 'restock' | 'habis'

export type ItemCategory =
  | 'Biji Kopi'
  | 'Dairy & Susu'
  | 'Pemanis & Sirup'
  | 'Bubuk & Perasa'
  | 'Kemasan & Bar'
  | string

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

export interface GroupedStockItem {
  itemId: string
  itemCode: string
  itemName: string
  categoryName: string
  baseUnit: string
  baseUnitId: string
  warehouseStock: number
  barStock: number
  totalStock: number
  minStockAlert: number
  status: StockStatus
  pricePerUnit?: number
  totalValue?: number
}

export interface StockSummary {
  totalItems: number
  totalStockValue: number
  needRestockCount: number
  outOfStockCount: number
  safeCount: number
}

export interface TransferFormData {
  itemId: string
  quantity: number
  notes?: string
}
