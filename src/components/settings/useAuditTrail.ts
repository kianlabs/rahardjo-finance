import { useEffect, useState } from 'react'

import { fetchAuditTrail, type AuditRecord } from '@/lib/audit/auditLog'
import { supabase } from '@/lib/supabase'

export const ALL_MOVEMENT_TYPES = 'ALL'

export function useAuditTrail() {
  const [records, setRecords] = useState<AuditRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [movementType, setMovementTypeState] = useState<string>(ALL_MOVEMENT_TYPES)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const refresh = () => {
    setIsLoading(true)
    setError(null)
    setRefreshTrigger((prev) => prev + 1)
  }

  const setMovementType = (value: string) => {
    setIsLoading(true)
    setMovementTypeState(value)
  }

  useEffect(() => {
    let isCancelled = false

    fetchAuditTrail(supabase, {
      limit: 100,
      movementType: movementType !== ALL_MOVEMENT_TYPES ? movementType : undefined,
    })
      .then((res) => {
        if (isCancelled) return
        if (res.error) {
          setError(res.error)
        } else {
          setRecords(res.data || [])
        }
      })
      .catch((err: unknown) => {
        if (isCancelled) return
        const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat audit log.'
        setError(msg)
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [movementType, refreshTrigger])

  return { records, isLoading, error, movementType, setMovementType, refresh }
}
