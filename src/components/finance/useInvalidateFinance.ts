import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { financeKeys } from '@/queries/finance'

/** Refreshes every finance query (charts, KPI cards) after a successful mutation. */
export function useInvalidateFinance() {
  const queryClient = useQueryClient()
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: financeKeys.all })
  }, [queryClient])
}
