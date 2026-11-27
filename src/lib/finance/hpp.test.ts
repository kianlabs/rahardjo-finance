import { describe, expect, it } from 'vitest'

import { aggregateMonthlyDailyMatrix, buildMonthlySoldByItemMap } from '../monthly/dailyMatrix'
import type { ItemBaseInfo, ShiftReportLineInfo } from '../monthly/types'
import {
  applyMonthlyWacFallback,
  buildHppItemsFromDailyMatrix,
  computeMonthlyWacSnapshot,
  computeNetMonthlyConsumption,
  type ConsumptionMovementEntry,
  type PurchaseCostEntry,
} from './hpp'

const baseItems: ItemBaseInfo[] = [
  {
    id: 'item-kopi',
    code: 'KP-01',
    name: 'Espresso Blend',
    categoryId: 'cat-1',
    categoryName: 'Kopi',
    baseUnitId: 'u-gr',
    unitSymbol: 'gr',
    monthlyUsageLimit: null,
    monthlyWarningThreshold: null,
    isActive: true,
  },
  {
    id: 'item-susu',
    code: 'SS-01',
    name: 'Susu Fresh',
    categoryId: 'cat-2',
    categoryName: 'Dairy',
    baseUnitId: 'u-ml',
    unitSymbol: 'ml',
    monthlyUsageLimit: null,
    monthlyWarningThreshold: null,
    isActive: true,
  },
  {
    id: 'item-tanpa-pakai',
    code: 'TP-01',
    name: 'Sirup Jarang Dipakai',
    categoryId: 'cat-3',
    categoryName: 'Sirup',
    baseUnitId: 'u-ml',
    unitSymbol: 'ml',
    monthlyUsageLimit: null,
    monthlyWarningThreshold: null,
    isActive: true,
  },
]

describe('HPP otomatis dari Daily Matrix (Fase 4 -> Fase 5)', () => {
  it('menghitung HPP per item dari totalConsumption (Terjual + Kalibrasi + Rusak) x WAC tanpa hitung ulang mentah', () => {
    const shiftLines: ShiftReportLineInfo[] = [
      {
        shiftReportId: 'r1',
        reportDate: '2025-10-01',
        itemId: 'item-kopi',
        soldQty: 100,
        calibrationQty: 10,
        wasteQty: 5,
      },
      {
        shiftReportId: 'r2',
        reportDate: '2025-10-02',
        itemId: 'item-kopi',
        soldQty: 85,
        calibrationQty: 0,
        wasteQty: 0,
      },
      {
        shiftReportId: 'r1',
        reportDate: '2025-10-01',
        itemId: 'item-susu',
        soldQty: 500,
        calibrationQty: 20,
        wasteQty: 30,
      },
    ]

    const matrix = aggregateMonthlyDailyMatrix(baseItems, shiftLines, '2025-10')
    const soldMap = buildMonthlySoldByItemMap(shiftLines)

    // Konsisten dengan buildMonthlySoldByItemMap untuk porsi Terjual
    expect(soldMap.get('item-kopi')).toBe(185)
    expect(soldMap.get('item-susu')).toBe(500)

    const purchases: PurchaseCostEntry[] = [
      { itemId: 'item-kopi', periodMonth: '2025-10', quantity: 1000, totalCost: 200000 }, // WAC 200/gr
      { itemId: 'item-susu', periodMonth: '2025-10', quantity: 1000, totalCost: 20000 }, // WAC 20/ml
    ]
    const wacOct = computeMonthlyWacSnapshot(purchases, '2025-10')
    const hppItems = buildHppItemsFromDailyMatrix(matrix, wacOct)

    // Item dengan konsumsi 0 tidak masuk HPP
    expect(hppItems).toHaveLength(2)

    const kopi = hppItems.find((i) => i.itemId === 'item-kopi')
    expect(kopi).toEqual({
      itemId: 'item-kopi',
      itemName: 'Espresso Blend',
      consumedBaseQty: 200, // 185 sold + 10 cal + 5 waste
      weightedAverageCost: 200,
      actualHpp: 40000,
    })

    const susu = hppItems.find((i) => i.itemId === 'item-susu')
    expect(susu).toEqual({
      itemId: 'item-susu',
      itemName: 'Susu Fresh',
      consumedBaseQty: 550, // 500 sold + 20 cal + 30 waste
      weightedAverageCost: 20,
      actualHpp: 11000,
    })
  })

  it('menjaga snapshot harga bulan lalu agar tidak berubah saat harga naik di bulan berikutnya', () => {
    const purchases: PurchaseCostEntry[] = [
      // Okt 2025: 100 gr @ Rp 200 = Rp 20.000 -> WAC Okt = Rp 200
      { itemId: 'item-kopi', periodMonth: '2025-10', quantity: 100, totalCost: 20000 },
      // Nov 2025: harga naik drastis, 100 gr @ Rp 400 = Rp 40.000 -> WAC Nov = (20.000 + 40.000)/200 = Rp 300
      { itemId: 'item-kopi', periodMonth: '2025-11', quantity: 100, totalCost: 40000 },
    ]

    const wacOct = computeMonthlyWacSnapshot(purchases, '2025-10')
    const wacNov = computeMonthlyWacSnapshot(purchases, '2025-11')

    expect(wacOct.get('item-kopi')).toBe(200)
    expect(wacNov.get('item-kopi')).toBe(300)

    // HPP Okt tetap 50 * 200 = 10.000 meskipun Nov sudah ada harga baru 400
    const matrixOct = aggregateMonthlyDailyMatrix(
      baseItems,
      [{ shiftReportId: 'r1', reportDate: '2025-10-10', itemId: 'item-kopi', soldQty: 50, calibrationQty: 0, wasteQty: 0 }],
      '2025-10',
    )
    const hppOct = buildHppItemsFromDailyMatrix(matrixOct, wacOct)
    expect(hppOct[0]?.actualHpp).toBe(10000)
  })

  it('melengkapi WAC kosong dari fallback Belanja Bulanan tanpa menimpa WAC yang sudah ada', () => {
    const rpcItems = [
      { itemId: 'item-kopi', itemName: 'Espresso Blend', consumedBaseQty: 10, weightedAverageCost: 250, actualHpp: 2500 },
      { itemId: 'item-susu', itemName: 'Susu Fresh', consumedBaseQty: 50, weightedAverageCost: null, actualHpp: null },
    ]
    const fallback = new Map<string, number>([
      ['item-kopi', 999], // tidak boleh menimpa 250
      ['item-susu', 22],
    ])
    const enriched = applyMonthlyWacFallback(rpcItems, fallback)
    expect(enriched[0]?.weightedAverageCost).toBe(250)
    expect(enriched[0]?.actualHpp).toBe(2500)
    expect(enriched[1]?.weightedAverageCost).toBe(22)
    expect(enriched[1]?.actualHpp).toBe(1100)
  })
})

describe('computeNetMonthlyConsumption (koreksi shift tidak dobel di HPP)', () => {
  it('mengurangi offset koreksi dan menahan movement koreksi di bulan movement asli', () => {
    const movements: ConsumptionMovementEntry[] = [
      // Submit asli Okt: terjual 30
      { itemId: 'item-kopi', movementType: 'SOLD_CONSUMPTION', baseQuantity: 30, effectiveDate: '2025-10-31', notes: 'Submit shift' },
      // Koreksi dilakukan di Nov (effectiveDate ikut movement asli 2025-10-31): offset -30, lalu nilai baru +20
      {
        itemId: 'item-kopi',
        movementType: 'STOCKTAKE_ADJUSTMENT',
        baseQuantity: 30,
        effectiveDate: '2025-10-31',
        notes: 'KOREKSI: offset shift lama',
      },
      {
        itemId: 'item-kopi',
        movementType: 'SOLD_CONSUMPTION',
        baseQuantity: 20,
        effectiveDate: '2025-10-31',
        notes: 'KOREKSI: nilai shift baru',
      },
      // Koreksi kedua: offset -20, lalu nilai baru +25
      {
        itemId: 'item-kopi',
        movementType: 'STOCKTAKE_ADJUSTMENT',
        baseQuantity: 20,
        effectiveDate: '2025-10-31',
        notes: 'KOREKSI: offset koreksi pertama',
      },
      {
        itemId: 'item-kopi',
        movementType: 'SOLD_CONSUMPTION',
        baseQuantity: 25,
        effectiveDate: '2025-10-31',
        notes: 'KOREKSI: nilai koreksi kedua',
      },
      // Stocktake biasa (bukan KOREKSI: offset) tidak mempengaruhi konsumsi HPP
      {
        itemId: 'item-kopi',
        movementType: 'STOCKTAKE_ADJUSTMENT',
        baseQuantity: 99,
        effectiveDate: '2025-10-31',
        notes: 'Penyesuaian stok opname',
      },
    ]

    const octConsumption = computeNetMonthlyConsumption(movements, '2025-10')
    const novConsumption = computeNetMonthlyConsumption(movements, '2025-11')

    expect(octConsumption.get('item-kopi')).toBe(25)
    expect(novConsumption.get('item-kopi')).toBeUndefined()
  })
})
