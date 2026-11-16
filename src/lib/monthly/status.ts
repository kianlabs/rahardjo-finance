import type { MonthlyStatus } from './types'

export function roundQty(num: number): number {
  return Math.round((num + Number.EPSILON) * 1000) / 1000
}

export function calcMonthlyStatus(
  usage: number,
  limit: number | null | undefined,
  threshold: number | null | undefined
): MonthlyStatus {
  if (limit === null || limit === undefined) {
    return 'NO_LIMIT'
  }

  if (usage >= limit) {
    return 'OVER_LIMIT'
  }

  if (threshold !== null && threshold !== undefined && usage >= threshold) {
    return 'WARNING'
  }

  return 'SAFE'
}

export function calcPercentageOfLimit(
  usage: number,
  limit: number | null | undefined
): number | null {
  if (limit === null || limit === undefined || limit <= 0) {
    return null
  }

  return roundQty((usage / limit) * 100)
}

export function getStatusLabel(status: MonthlyStatus): string {
  switch (status) {
    case 'OVER_LIMIT':
      return 'Melewati batas'
    case 'WARNING':
      return 'Peringatan'
    case 'SAFE':
      return 'Aman'
    case 'NO_LIMIT':
      return 'Belum ada batas'
  }
}
