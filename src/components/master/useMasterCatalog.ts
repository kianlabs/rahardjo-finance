import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { fetchMasterCatalog, type MasterCatalog, type MasterMutation } from '@/lib/master/data'

export type MasterAction = () => Promise<MasterMutation>

/** Runs a mutation; resolves with the error message, or null on success. */
export type RunMasterAction = (action: MasterAction, success: string) => Promise<string | null>

export function useMasterCatalog(includeCosts: boolean) {
  const [catalog, setCatalog] = useState<MasterCatalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    const result = await fetchMasterCatalog(includeCosts)
    setCatalog(result.data)
    setError(result.error)
    setLoading(false)
  }, [includeCosts])

  useEffect(() => {
    let cancelled = false
    fetchMasterCatalog(includeCosts).then((result) => {
      if (cancelled) return
      setCatalog(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [includeCosts])

  const run: RunMasterAction = useCallback(
    async (action, success) => {
      setBusy(true)
      setError(null)
      const result = await action()
      if (!result.success) {
        setBusy(false)
        return result.error ?? 'Gagal menyimpan perubahan.'
      }
      toast.success(success)
      await reload()
      setBusy(false)
      return null
    },
    [reload],
  )

  return { catalog, loading, error, setError, busy, run, reload }
}
