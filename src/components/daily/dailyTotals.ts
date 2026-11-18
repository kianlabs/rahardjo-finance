import type { DailyItemRow } from '@/lib/daily/aggregate'

export interface DailyUsageTotals {
  sold: number
  calibration: number
  waste: number
  mismatchCount: number
}

const round3 = (value: number) => Math.round(value * 1000) / 1000

/** Sums across all items (mixed units), matching the page's previous totals. */
export function computeDailyTotals(items: DailyItemRow[]): DailyUsageTotals {
  return {
    sold: round3(items.reduce((sum, it) => sum + it.soldQty, 0)),
    calibration: round3(items.reduce((sum, it) => sum + it.calibrationQty, 0)),
    waste: round3(items.reduce((sum, it) => sum + it.wasteQty, 0)),
    mismatchCount: items.filter((it) => it.hasMismatch).length,
  }
}
