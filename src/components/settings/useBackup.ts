import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import type { BackupLogEntry, BackupResult } from '@/lib/backup/backupNow'
import { executeBackupNow } from '@/lib/backup/backupService'
import { settingsKeys, useBackupLogsQuery } from '@/queries/settings'
import { errorMessage } from '@/queries/unwrap'
import { useRestore } from './useRestore'

const EMPTY_LOGS: BackupLogEntry[] = []

export function useBackupLogs() {
  const queryClient = useQueryClient()
  const query = useBackupLogsQuery()

  const load = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: settingsKeys.backupLogs() })
  }, [queryClient])

  return {
    logs: query.data ?? EMPTY_LOGS,
    error: query.error ? errorMessage(query.error) : null,
    load,
  }
}

export function useBackupNow(onDone: () => void) {
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [result, setResult] = useState<BackupResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const backupNow = async () => {
    setIsBackingUp(true)
    setError(null)
    setResult(null)
    try {
      const backup = await executeBackupNow()
      setResult(backup)
      onDone()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses backup data.'
      setError(msg)
    } finally {
      setIsBackingUp(false)
    }
  }

  return { isBackingUp, result, error, backupNow }
}

/** Owns backup/restore state; call at page level so it survives tab switches. */
export function useBackupRestore() {
  const logs = useBackupLogs()
  const reloadLogs = () => void logs.load()
  const backup = useBackupNow(reloadLogs)
  const restore = useRestore(reloadLogs)
  return { logs, reloadLogs, backup, restore }
}
