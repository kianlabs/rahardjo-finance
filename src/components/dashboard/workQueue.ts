import type { DashboardModel } from '@/lib/dashboard/summary'
import type { PageId } from '@/types/navigation'

export type WorkTone = 'bad' | 'warn' | 'neutral'

export interface WorkQueueItem {
  key: string
  title: string
  detail: string
  badgeLabel: string
  tone: WorkTone
  actionLabel: string
  actionPage: PageId
}

const quantity = (value: number) => value.toLocaleString('id-ID')

/** Exceptions that need action, each with one target page. Finance items only for ADMIN. */
export function buildWorkQueue(model: DashboardModel, includeFinance: boolean): WorkQueueItem[] {
  const stock = includeFinance
    ? model.stockAlerts.map<WorkQueueItem>((alert) => ({
        key: `stock-${alert.itemId}`,
        title: alert.itemName,
        detail: `Sisa stok: ${quantity(alert.totalStock)} ${alert.baseUnit}`,
        badgeLabel: alert.status === 'habis' ? 'Stok habis' : 'Perlu restock',
        tone: alert.status === 'habis' ? 'bad' : 'warn',
        actionLabel: 'Buka gudang',
        actionPage: 'warehouse',
      }))
    : []

  const usage = model.usageAlerts.map<WorkQueueItem>((alert) => ({
    key: `usage-${alert.itemId}`,
    title: alert.itemName,
    detail: `Pemakaian ${quantity(alert.totalUsage)} / ${quantity(alert.monthlyUsageLimit)} ${alert.unitSymbol}`,
    badgeLabel: alert.status === 'OVER_LIMIT' ? 'Melebihi kuota' : 'Mendekati batas',
    tone: alert.status === 'OVER_LIMIT' ? 'bad' : 'warn',
    actionLabel: 'Lihat rekap',
    actionPage: 'monthly',
  }))

  const shifts = model.todayShifts
    .filter((shift) => shift.status === 'NOT_CREATED')
    .map<WorkQueueItem>((shift) => ({
      key: `shift-${shift.shiftCode}`,
      title: `${shift.shiftName} belum dibuat`,
      detail: 'Laporan shift hari ini belum diisi.',
      badgeLabel: 'Belum dibuat',
      tone: 'neutral',
      actionLabel: 'Buat shift',
      actionPage: 'shift',
    }))

  const hpp: WorkQueueItem[] =
    includeFinance && !model.hasConsumption
      ? [
          {
            key: 'hpp-empty',
            title: 'HPP bulan ini belum bisa dihitung',
            detail: 'Belum ada konsumsi bahan tercatat bulan ini.',
            badgeLabel: 'Belum dihitung',
            tone: 'warn',
            actionLabel: 'Lihat laba rugi',
            actionPage: 'finance',
          },
        ]
      : []

  return [...stock, ...usage, ...shifts, ...hpp]
}

export interface RevenueComparison {
  text: string
  tone: 'good' | 'bad' | 'neutral'
}

export function compareRevenue(model: DashboardModel): RevenueComparison | null {
  const { prevRevenue, prevMonthLabel, revenue } = model
  if (prevRevenue === null || !prevMonthLabel) return null
  if (prevRevenue > 0) {
    const pct = ((revenue - prevRevenue) / prevRevenue) * 100
    if (pct > 0.5) return { text: `Naik ${pct.toFixed(0)}% dari ${prevMonthLabel}`, tone: 'good' }
    if (pct < -0.5) return { text: `Turun ${Math.abs(pct).toFixed(0)}% dari ${prevMonthLabel}`, tone: 'bad' }
    return { text: `Sama dengan ${prevMonthLabel}`, tone: 'neutral' }
  }
  if (revenue > 0) return { text: `Pendapatan pertama sejak ${prevMonthLabel}`, tone: 'good' }
  return { text: `${prevMonthLabel} juga belum ada pendapatan`, tone: 'neutral' }
}
