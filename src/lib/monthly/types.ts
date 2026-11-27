export type MonthlyStatus = 'OVER_LIMIT' | 'WARNING' | 'SAFE' | 'NO_LIMIT'

export interface ItemBaseInfo {
  id: string
  code: string
  name: string
  categoryId: string | null
  categoryName: string
  baseUnitId: string
  unitSymbol: string
  monthlyUsageLimit: number | null
  monthlyWarningThreshold: number | null
  isActive: boolean
}

export interface ShiftReportLineInfo {
  shiftReportId: string
  reportDate?: string
  itemId: string
  soldQty: number
  calibrationQty: number
  wasteQty: number
}

export interface MonthlyDailyMatrixRow {
  itemId: string
  itemCode: string
  itemName: string
  categoryName: string
  unitSymbol: string
  dailySold: number[]
  totalSold: number
  calibrationQty: number
  wasteQty: number
  totalConsumption: number
}

export interface MonthlyDailyMatrix {
  yearMonth: string
  daysInMonth: number
  rows: MonthlyDailyMatrixRow[]
}

export interface MonthlyItemUsage {
  itemId: string
  itemCode: string
  itemName: string
  categoryId: string | null
  categoryName: string
  unitSymbol: string
  soldQty: number
  calibrationQty: number
  wasteQty: number
  totalUsage: number
  monthlyUsageLimit: number | null
  monthlyWarningThreshold: number | null
  percentageOfLimit: number | null
  status: MonthlyStatus
}

export interface MonthlySummary {
  overLimitCount: number
  warningCount: number
  noLimitCount: number
  safeCount: number
  totalActiveItems: number
}

export interface MonthRange {
  yearMonth: string
  startDate: string
  endDateExclusive: string
}
