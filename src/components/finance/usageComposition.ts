import type { MonthlyItemUsage } from '@/lib/monthly/types'

export interface UsageShare {
  key: 'sold' | 'calibration' | 'waste'
  label: string
  qty: number
  pct: number
  /** Porsi HPP aktual, dibagi menurut proporsi jumlah pemakaian. null bila HPP belum lengkap. */
  cost: number | null
}

/** Terjual / Kalibrasi / Rusak totals from the monthly recap, with HPP allocated by quantity share. */
export function buildUsageComposition(items: MonthlyItemUsage[], actualHpp: number | null) {
  const sold = items.reduce((sum, item) => sum + item.soldQty, 0)
  const calibration = items.reduce((sum, item) => sum + item.calibrationQty, 0)
  const waste = items.reduce((sum, item) => sum + item.wasteQty, 0)
  const total = sold + calibration + waste
  const soldPct = total > 0 ? (sold / total) * 100 : 0
  const calPct = total > 0 ? (calibration / total) * 100 : 0
  const wastePct = Math.max(0, 100 - soldPct - calPct)
  const soldCost = actualHpp !== null ? Math.round(actualHpp * (soldPct / 100)) : null
  const calCost = actualHpp !== null ? Math.round(actualHpp * (calPct / 100)) : null
  const wasteCost =
    actualHpp !== null && soldCost !== null && calCost !== null ? Math.max(0, actualHpp - soldCost - calCost) : null
  const shares: UsageShare[] = [
    { key: 'sold', label: 'Terjual', qty: sold, pct: soldPct, cost: soldCost },
    { key: 'calibration', label: 'Kalibrasi mesin', qty: calibration, pct: calPct, cost: calCost },
    { key: 'waste', label: 'Rusak / kedaluwarsa', qty: waste, pct: total > 0 ? wastePct : 0, cost: wasteCost },
  ]
  return { total, shares }
}
