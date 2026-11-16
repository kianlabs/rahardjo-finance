import type { GroupedStockItem, StockStatus, StockSummary } from '../../types/warehouse'

export interface RawStockBalance {
  item_id: string
  item_code: string
  item_name: string
  category_name: string
  base_unit: string
  location_id: string
  location_code: string
  location_name: string
  stock_on_hand: number
  min_stock_alert: number
  stock_status: StockStatus
}

export interface RawStockValuation {
  item_id: string
  stock_quantity: number
  default_unit_cost: number
  estimated_stock_value: number
}

interface ItemAccumulator {
  whRow?: RawStockBalance
  barRow?: RawStockBalance
  fallbackRow: RawStockBalance
}

export function groupStockBalances(
  balances: RawStockBalance[],
  itemUnits?: Record<string, string>,
  valuations?: RawStockValuation[]
): GroupedStockItem[] {
  const itemMap = new Map<string, ItemAccumulator>()

  for (const row of balances) {
    const existing = itemMap.get(row.item_id)
    if (!existing) {
      itemMap.set(row.item_id, {
        whRow: row.location_code === 'WH_MAIN' ? row : undefined,
        barRow: row.location_code === 'BAR_OPS' ? row : undefined,
        fallbackRow: row,
      })
      continue
    }

    if (row.location_code === 'WH_MAIN') {
      existing.whRow = row
    } else if (row.location_code === 'BAR_OPS') {
      existing.barRow = row
    }
  }

  const valMap = valuations
    ? new Map(valuations.map((v) => [v.item_id, v]))
    : null

  const results: GroupedStockItem[] = []

  for (const [itemId, group] of itemMap) {
    const ref = group.whRow ?? group.fallbackRow
    const whStock = Number(group.whRow?.stock_on_hand) || 0
    const barStock = Number(group.barRow?.stock_on_hand) || 0
    const status = group.whRow?.stock_status ?? ref.stock_status ?? 'aman'
    const val = valMap?.get(itemId)

    results.push({
      itemId,
      itemCode: ref.item_code,
      itemName: ref.item_name,
      categoryName: ref.category_name,
      baseUnit: ref.base_unit,
      baseUnitId: itemUnits?.[itemId] ?? '',
      warehouseStock: whStock,
      barStock,
      totalStock: whStock + barStock,
      minStockAlert: Number(ref.min_stock_alert) || 0,
      status,
      pricePerUnit: val ? Number(val.default_unit_cost) || 0 : undefined,
      totalValue: val ? Number(val.estimated_stock_value) || 0 : undefined,
    })
  }

  return results
}

export function calculateStockSummary(
  items: GroupedStockItem[],
  valuations?: RawStockValuation[]
): StockSummary {
  let safeCount = 0
  let needRestockCount = 0
  let outOfStockCount = 0

  for (const item of items) {
    if (item.status === 'habis') {
      outOfStockCount += 1
    } else if (item.status === 'restock') {
      needRestockCount += 1
    } else {
      safeCount += 1
    }
  }

  let totalStockValue = 0
  if (valuations && valuations.length > 0) {
    totalStockValue = valuations.reduce(
      (sum, v) => sum + (Number(v.estimated_stock_value) || 0),
      0
    )
  }

  return {
    totalItems: items.length,
    safeCount,
    needRestockCount,
    outOfStockCount,
    totalStockValue,
  }
}

export function filterStockItems(
  items: GroupedStockItem[],
  query: string,
  category: string,
  status: 'all' | StockStatus
): GroupedStockItem[] {
  const q = query.trim().toLowerCase()

  return items.filter((item) => {
    if (status !== 'all' && item.status !== status) {
      return false
    }
    if (category !== 'all' && item.categoryName !== category) {
      return false
    }
    if (q.length > 0) {
      const matchName = item.itemName.toLowerCase().includes(q)
      const matchCode = item.itemCode.toLowerCase().includes(q)
      if (!matchName && !matchCode) {
        return false
      }
    }
    return true
  })
}

export function extractCategories(items: GroupedStockItem[]): string[] {
  const set = new Set<string>()
  for (const item of items) {
    if (item.categoryName) {
      set.add(item.categoryName)
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b))
}
