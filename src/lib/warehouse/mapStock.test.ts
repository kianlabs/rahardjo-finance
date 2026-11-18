import { describe, expect, it } from 'vitest'

import {
  calculateStockSummary,
  extractCategories,
  filterStockItems,
  groupStockBalances,
  type RawStockBalance,
  type RawStockValuation,
} from './mapStock'

describe('mapStock pure mapping logic', () => {
  const sampleBalances: RawStockBalance[] = [
    {
      item_id: 'item-1',
      item_code: 'A0001',
      item_name: 'Beans Espresso',
      category_name: 'Biji Kopi',
      base_unit: 'gr',
      location_id: 'loc-wh',
      location_code: 'WH_MAIN',
      location_name: 'Gudang Utama',
      stock_on_hand: 4000,
      min_stock_alert: 2000,
      stock_status: 'aman',
    },
    {
      item_id: 'item-1',
      item_code: 'A0001',
      item_name: 'Beans Espresso',
      category_name: 'Biji Kopi',
      base_unit: 'gr',
      location_id: 'loc-bar',
      location_code: 'BAR_OPS',
      location_name: 'Bar Operasional',
      stock_on_hand: 500,
      min_stock_alert: 2000,
      stock_status: 'restock',
    },
    {
      item_id: 'item-2',
      item_code: 'A0002',
      item_name: 'Fresh Milk',
      category_name: 'Dairy & Susu',
      base_unit: 'ml',
      location_id: 'loc-wh',
      location_code: 'WH_MAIN',
      location_name: 'Gudang Utama',
      stock_on_hand: 1200,
      min_stock_alert: 3000,
      stock_status: 'restock',
    },
    {
      item_id: 'item-3',
      item_code: 'A0003',
      item_name: 'Paper Cup 8oz',
      category_name: 'Kemasan & Bar',
      base_unit: 'pcs',
      location_id: 'loc-wh',
      location_code: 'WH_MAIN',
      location_name: 'Gudang Utama',
      stock_on_hand: 0,
      min_stock_alert: 50,
      stock_status: 'habis',
    },
  ]

  const sampleUnits = {
    'item-1': 'unit-gr-uuid',
    'item-2': 'unit-ml-uuid',
    'item-3': 'unit-pcs-uuid',
  }

  const sampleValuations: RawStockValuation[] = [
    {
      item_id: 'item-1',
      stock_quantity: 4500,
      default_unit_cost: 200,
      estimated_stock_value: 900000,
    },
    {
      item_id: 'item-2',
      stock_quantity: 1200,
      default_unit_cost: 20,
      estimated_stock_value: 24000,
    },
    {
      item_id: 'item-3',
      stock_quantity: 0,
      default_unit_cost: 500,
      estimated_stock_value: 0,
    },
  ]

  it('mengelompokkan stok Gudang dan Bar berdampingan serta mengambil status dari WH_MAIN', () => {
    const grouped = groupStockBalances(sampleBalances, sampleUnits, sampleValuations)

    expect(grouped).toHaveLength(3)

    const item1 = grouped.find((i) => i.itemId === 'item-1')
    expect(item1).toBeDefined()
    expect(item1?.warehouseStock).toBe(4000)
    expect(item1?.barStock).toBe(500)
    expect(item1?.totalStock).toBe(4500)
    // WH_MAIN adalah 'aman', meski BAR_OPS 'restock' -> status harus WH_MAIN 'aman'
    expect(item1?.status).toBe('aman')
    expect(item1?.baseUnitId).toBe('unit-gr-uuid')
    expect(item1?.pricePerUnit).toBe(200)
    expect(item1?.totalValue).toBe(900000)

    const item2 = grouped.find((i) => i.itemId === 'item-2')
    expect(item2?.warehouseStock).toBe(1200)
    expect(item2?.barStock).toBe(0)
    expect(item2?.status).toBe('restock')
  })

  it('tidak menyertakan harga jika valuasi tidak diberikan (mode Barista)', () => {
    const grouped = groupStockBalances(sampleBalances, sampleUnits, undefined)

    const item1 = grouped.find((i) => i.itemId === 'item-1')
    expect(item1?.pricePerUnit).toBeUndefined()
    expect(item1?.totalValue).toBeUndefined()
  })

  it('menghitung ringkasan stok (total, aman, restock, habis, total nilai)', () => {
    const grouped = groupStockBalances(sampleBalances, sampleUnits, sampleValuations)
    const summary = calculateStockSummary(grouped, sampleValuations)

    expect(summary.totalItems).toBe(3)
    expect(summary.safeCount).toBe(1)
    expect(summary.needRestockCount).toBe(1)
    expect(summary.outOfStockCount).toBe(1)
    expect(summary.totalStockValue).toBe(924000)
  })

  it('menghitung ringkasan tanpa nilai stok jika valuasi tidak tersedia', () => {
    const grouped = groupStockBalances(sampleBalances, sampleUnits)
    const summary = calculateStockSummary(grouped)

    expect(summary.totalStockValue).toBe(0)
  })

  it('memfilter item berdasarkan pencarian teks, kategori, dan tab status', () => {
    const grouped = groupStockBalances(sampleBalances, sampleUnits)

    const byQuery = filterStockItems(grouped, 'milk', 'all', 'all')
    expect(byQuery).toHaveLength(1)
    expect(byQuery[0].itemCode).toBe('A0002')

    const byCategory = filterStockItems(grouped, '', 'Biji Kopi', 'all')
    expect(byCategory).toHaveLength(1)
    expect(byCategory[0].itemName).toBe('Beans Espresso')

    const byStatus = filterStockItems(grouped, '', 'all', 'habis')
    expect(byStatus).toHaveLength(1)
    expect(byStatus[0].itemName).toBe('Paper Cup 8oz')
  })

  it('mengekstrak kategori unik dalam urutan alfabetis', () => {
    const grouped = groupStockBalances(sampleBalances, sampleUnits)
    const categories = extractCategories(grouped)

    expect(categories).toEqual(['Biji Kopi', 'Dairy & Susu', 'Kemasan & Bar'])
  })
})
