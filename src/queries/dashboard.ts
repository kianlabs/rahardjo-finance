import { useQuery } from '@tanstack/react-query'

import { loadDashboard } from '@/lib/dashboard/load'
import { unwrap } from './unwrap'

export const dashboardKeys = {
  summary: ['dashboard', 'summary'] as const,
}

export function useDashboardQuery() {
  return useQuery({
    queryKey: dashboardKeys.summary,
    queryFn: () => unwrap(loadDashboard(), 'Gagal memuat beranda'),
  })
}
