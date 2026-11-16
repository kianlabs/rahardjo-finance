import type {
  ItemBaseInfo,
  MonthlyItemUsage,
  MonthlySummary,
  ShiftReportLineInfo,
} from './types'
import { calcMonthlyStatus, calcPercentageOfLimit, roundQty } from './status'

interface LineAccumulator {
  soldQty: number
  calibrationQty: number
  wasteQty: number
}

function sumLinesByItem(lines: ShiftReportLineInfo[]): Map<string, LineAccumulator> {
  const map = new Map<string, LineAccumulator>()

  for (const line of lines) {
    const existing = map.get(line.itemId)
    if (!existing) {
      map.set(line.itemId, {
        soldQty: line.soldQty || 0,
        calibrationQty: line.calibrationQty || 0,
        wasteQty: line.wasteQty || 0,
      })
      continue
    }

    existing.soldQty = roundQty(existing.soldQty + (line.soldQty || 0))
    existing.calibrationQty = roundQty(existing.calibrationQty + (line.calibrationQty || 0))
    existing.wasteQty = roundQty(existing.wasteQty + (line.wasteQty || 0))
  }

  return map
}

export function aggregateMonthlyUsage(
  items: ItemBaseInfo[],
  lines: ShiftReportLineInfo[]
): MonthlyItemUsage[] {
  const lineMap = sumLinesByItem(lines)

  return items.map((item) => {
    const acc = lineMap.get(item.id)
    const soldQty = acc ? roundQty(acc.soldQty) : 0
    const calibrationQty = acc ? roundQty(acc.calibrationQty) : 0
    const wasteQty = acc ? roundQty(acc.wasteQty) : 0
    const totalUsage = roundQty(soldQty + calibrationQty)

    const status = calcMonthlyStatus(
      totalUsage,
      item.monthlyUsageLimit,
      item.monthlyWarningThreshold
    )
    const percentageOfLimit = calcPercentageOfLimit(totalUsage, item.monthlyUsageLimit)

    return {
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      unitSymbol: item.unitSymbol,
      soldQty,
      calibrationQty,
      wasteQty,
      totalUsage,
      monthlyUsageLimit: item.monthlyUsageLimit,
      monthlyWarningThreshold: item.monthlyWarningThreshold,
      percentageOfLimit,
      status,
    }
  })
}

export function calcMonthlySummary(items: MonthlyItemUsage[]): MonthlySummary {
  let overLimitCount = 0
  let warningCount = 0
  let noLimitCount = 0
  let safeCount = 0

  for (const item of items) {
    if (item.status === 'OVER_LIMIT') {
      overLimitCount += 1
      continue
    }
    if (item.status === 'WARNING') {
      warningCount += 1
      continue
    }
    if (item.status === 'NO_LIMIT') {
      noLimitCount += 1
      continue
    }
    safeCount += 1
  }

  return {
    overLimitCount,
    warningCount,
    noLimitCount,
    safeCount,
    totalActiveItems: items.length,
  }
}
