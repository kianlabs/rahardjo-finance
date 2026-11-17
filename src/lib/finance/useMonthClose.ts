import { useCallback, useEffect, useState } from 'react'

import { loadMonthClose, type MonthClose } from './api'

export function useMonthClose(yearMonth: string) {
  const [data, setData] = useState<MonthClose | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => {
    setReloadKey((value) => value + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      const result = await loadMonthClose(yearMonth)
      if (cancelled) return
      setData(result.data)
      setError(result.error)
      setIsLoading(false)
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [yearMonth, reloadKey])

  return { data, error, isLoading, reload }
}
