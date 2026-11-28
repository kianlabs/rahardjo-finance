import type { MonthlyDailyMatrix } from '../monthly/types'
import type { HppItemView } from './calc'
import { roundMoney } from './calc'

export interface PurchaseCostEntry {
  itemId: string
  /** Periode bulan transaksi/pembelian dalam format YYYY-MM. */
  periodMonth: string
  /** Kuantitas realisasi (satuan dasar). Harus > 0 untuk masuk perhitungan WAC. */
  quantity: number
  /** Total biaya aktual untuk kuantitas tersebut (Cost). */
  totalCost: number
}

export interface ConsumptionMovementEntry {
  itemId: string
  movementType: 'SOLD_CONSUMPTION' | 'CALIBRATION' | 'WASTE' | 'EXPIRED' | 'STOCKTAKE_ADJUSTMENT'
  baseQuantity: number
  /** Tanggal efektif dalam format YYYY-MM-DD (untuk movement koreksi, mengikuti movement asli). */
  effectiveDate: string
  notes?: string | null
}

/**
 * Menghitung snapshot Harga Satuan Weighted Average (BR-003) per item sampai akhir
 * bulan target (`periodMonth <= yearMonth`).
 *
 * Perubahan harga pada bulan berikutnya (`periodMonth > yearMonth`) TIDAK ikut
 * masuk ke snapshot bulan lalu sehingga histori HPP bulan lalu tetap terjaga.
 */
export function computeMonthlyWacSnapshot(
  entries: readonly PurchaseCostEntry[],
  yearMonth: string,
): Map<string, number> {
  const totals = new Map<string, { qty: number; cost: number }>()

  for (const entry of entries) {
    if (!entry.itemId || entry.periodMonth > yearMonth) continue
    if (!Number.isFinite(entry.quantity) || entry.quantity <= 0) continue
    if (!Number.isFinite(entry.totalCost) || entry.totalCost < 0) continue

    const acc = totals.get(entry.itemId)
    if (acc) {
      acc.qty += entry.quantity
      acc.cost += entry.totalCost
    } else {
      totals.set(entry.itemId, { qty: entry.quantity, cost: entry.totalCost })
    }
  }

  const snapshot = new Map<string, number>()
  for (const [itemId, acc] of totals.entries()) {
    if (acc.qty > 0) {
      snapshot.set(itemId, acc.cost / acc.qty)
    }
  }
  return snapshot
}

/**
 * Membangun daftar HPP per item langsung dari agregat `MonthlyDailyMatrix` (Fase 4).
 *
 * Memakai `row.totalConsumption` (= totalSold + calibrationQty + wasteQty) yang sudah
 * dihitung oleh `aggregateMonthlyDailyMatrix` di `src/lib/monthly/dailyMatrix.ts`,
 * sehingga tidak menghitung ulang dari shift mentah dan tidak memotong stok 2x.
 */
export function buildHppItemsFromDailyMatrix(
  matrix: MonthlyDailyMatrix,
  wacByItem: ReadonlyMap<string, number>,
): HppItemView[] {
  const items: HppItemView[] = []

  for (const row of matrix.rows) {
    if (!Number.isFinite(row.totalConsumption) || row.totalConsumption <= 0) continue
    const wac = wacByItem.get(row.itemId) ?? null
    const actualHpp = wac === null ? null : roundMoney(row.totalConsumption * wac)
    items.push({
      itemId: row.itemId,
      itemName: row.itemName,
      consumedBaseQty: row.totalConsumption,
      weightedAverageCost: wac,
      actualHpp,
    })
  }

  items.sort((a, b) => a.itemName.localeCompare(b.itemName, 'id'))
  return items
}

/**
 * Melengkapi item HPP yang belum memiliki WAC (weightedAverageCost === null)
 * dari snapshot WAC bulanan (mis. dari Belanja Bulanan Fase 2).
 * Item yang sudah memiliki WAC dari server tidak diubah.
 */
export function applyMonthlyWacFallback(
  items: readonly HppItemView[],
  wacByItem: ReadonlyMap<string, number>,
): HppItemView[] {
  return items.map((item) => {
    if (item.weightedAverageCost !== null) return item
    const fallbackWac = wacByItem.get(item.itemId)
    if (fallbackWac === undefined) return item
    return {
      ...item,
      weightedAverageCost: fallbackWac,
      actualHpp: roundMoney(item.consumedBaseQty * fallbackWac),
    }
  })
}

/**
 * Menghitung konsumsi bersih per item pada bulan target (`yearMonth`, format YYYY-MM)
 * sesuai aturan `get_hpp_month` (migrasi 20261120000001):
 * - SOLD_CONSUMPTION / CALIBRATION / WASTE / EXPIRED bernilai +baseQuantity
 * - STOCKTAKE_ADJUSTMENT dengan catatan 'KOREKSI: offset %' bernilai -baseQuantity
 * - Movement koreksi memakai tanggal efektif movement asli sehingga tidak menggeser bulan
 *   dan tidak terhitung 2x.
 */
export function computeNetMonthlyConsumption(
  movements: readonly ConsumptionMovementEntry[],
  yearMonth: string,
): Map<string, number> {
  const prefix = `${yearMonth}-`
  const netByItem = new Map<string, number>()

  for (const movement of movements) {
    if (!movement.effectiveDate.startsWith(prefix)) continue
    if (!Number.isFinite(movement.baseQuantity)) continue

    let sign: number
    if (
      movement.movementType === 'SOLD_CONSUMPTION' ||
      movement.movementType === 'CALIBRATION' ||
      movement.movementType === 'WASTE' ||
      movement.movementType === 'EXPIRED'
    ) {
      sign = 1
    } else if (
      movement.movementType === 'STOCKTAKE_ADJUSTMENT' &&
      ((movement.notes ?? '').startsWith('KOREKSI: offset ') ||
        (movement.notes ?? '').startsWith('HAPUS: offset '))
    ) {
      sign = -1
    } else {
      continue
    }

    const next = (netByItem.get(movement.itemId) ?? 0) + sign * movement.baseQuantity
    netByItem.set(movement.itemId, Math.round(next * 1000) / 1000)
  }

  return netByItem
}
