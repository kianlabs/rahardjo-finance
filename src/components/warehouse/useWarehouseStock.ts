import { useCallback, useEffect, useMemo, useState } from 'react'

import { fetchWarehouseStock, type StockBalanceRow, type StockValuationRow } from '../../lib/data/stock'
import {
  calculateStockSummary,
  extractCategories,
  groupStockBalances,
} from '../../lib/warehouse/mapStock'

export function useWarehouseStock(showCosts: boolean) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [balances, setBalances] = useState<StockBalanceRow[]>([])
  const [itemUnits, setItemUnits] = useState<Record<string, string>>({})
  const [valuations, setValuations] = useState<StockValuationRow[] | undefined>()
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => {
    setLoading(true)
    setReloadKey((prev) => prev + 1)
  }, [])

  useEffect(() => {
    let isCancelled = false

    async function loadData() {
      setError(null)
      const res = await fetchWarehouseStock(showCosts)
      if (isCancelled) return

      if (res.error || !res.data) {
        setError(res.error || 'Gagal memuat data inventaris gudang')
        setLoading(false)
        return
      }

      setBalances(res.data.balances)
      setItemUnits(res.data.itemUnits)
      setValuations(res.data.valuations)
      setLoading(false)
    }

    void loadData()

    return () => {
      isCancelled = true
    }
  }, [showCosts, reloadKey])

  const groupedItems = useMemo(() => {
    return groupStockBalances(balances, itemUnits, valuations)
  }, [balances, itemUnits, valuations])

  const summary = useMemo(() => {
    return calculateStockSummary(groupedItems, valuations)
  }, [groupedItems, valuations])

  const categories = useMemo(() => {
    return extractCategories(groupedItems)
  }, [groupedItems])

  return {
    loading,
    error,
    groupedItems,
    summary,
    categories,
    reload,
  }
}
