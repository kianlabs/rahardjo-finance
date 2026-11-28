import { useCallback, useState } from 'react'

import type { AuditRecord } from '@/lib/audit/auditLog'
import { ALL_MOVEMENT_TYPES, useAuditTrailQuery } from '@/queries/settings'
import { errorMessage } from '@/queries/unwrap'

export { ALL_MOVEMENT_TYPES }

const EMPTY_RECORDS: AuditRecord[] = []

export function useAuditTrail() {
  const [movementType, setMovementType] = useState<string>(ALL_MOVEMENT_TYPES)
  const query = useAuditTrailQuery(movementType)

  const refresh = useCallback(() => {
    void query.refetch()
  }, [query])

  return {
    records: query.data ?? EMPTY_RECORDS,
    isLoading: query.isFetching,
    error: query.error ? errorMessage(query.error) : null,
    movementType,
    setMovementType,
    refresh,
  }
}
