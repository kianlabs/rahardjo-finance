import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchWarehouseStock } from '@/lib/data/stock'
import { calculateStockSummary, extractCategories, groupStockBalances } from '@/lib/warehouse/mapStock'
import { dashboardKeys } from '@/queries/dashboard'
import { errorMessage, unwrap } from '@/queries/unwrap'

export const warehouseKeys = {
  all: ['warehouse'] as const,
  stock: (showCosts: boolean) => ['warehouse', 'stock', showCosts] as const,
}

export function useWarehouseStock(showCosts: boolean) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: warehouseKeys.stock(showCosts),
    queryFn: () => unwrap(fetchWarehouseStock(showCosts), 'Gagal memuat data inventaris gudang'),
  })

  const groupedItems = useMemo(
    () => (query.data ? groupStockBalances(query.data.balances, query.data.itemUnits, query.data.valuations) : []),
    [query.data],
  )
  const summary = useMemo(
    () => calculateStockSummary(groupedItems, query.data?.valuations),
    [groupedItems, query.data?.valuations],
  )
  const categories = useMemo(() => extractCategories(groupedItems), [groupedItems])

  // Stock changes also move dashboard numbers, so both caches are refreshed.
  const reload = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.summary })
  }, [queryClient])

  return {
    loading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error ? errorMessage(query.error) : null,
    groupedItems,
    summary,
    categories,
    reload,
  }
}
