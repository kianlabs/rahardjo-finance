import { useQuery } from '@tanstack/react-query'

import type { DailyReportAggregate } from '@/lib/daily/aggregate'
import type { DailyRevenueSummary } from '@/lib/daily/revenue'
import { fetchDailyReportData } from '@/lib/data/dailyReport'

export interface DailyReportPayload {
  data: DailyReportAggregate
  revenue: DailyRevenueSummary | null
}

export const dailyKeys = {
  all: ['daily'] as const,
  report: (date: string, includeRevenue: boolean) => ['daily', 'report', date, includeRevenue] as const,
}

async function loadDailyReport(date: string, includeRevenue: boolean): Promise<DailyReportPayload> {
  const result = await fetchDailyReportData(date, { includeRevenue })
  if (!result.success) {
    throw new Error(result.error || 'Gagal memuat rekap harian')
  }
  return { data: result.data, revenue: result.revenue }
}

export function useDailyReportQuery(date: string, includeRevenue: boolean) {
  return useQuery({
    queryKey: dailyKeys.report(date, includeRevenue),
    queryFn: () => loadDailyReport(date, includeRevenue),
  })
}
