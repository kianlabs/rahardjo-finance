import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { dashboardKeys } from '@/queries/dashboard'
import { financeKeys } from '@/queries/finance'

/** Refreshes every finance and dashboard query (charts, KPI cards) after a successful mutation. */
export function useInvalidateFinance() {
  const queryClient = useQueryClient()
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: financeKeys.all })
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.summary })
  }, [queryClient])
}
