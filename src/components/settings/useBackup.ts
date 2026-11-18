import { useCallback, useEffect, useState } from 'react'

import { executeBackupNow, listBackupLogs, type BackupLogEntry, type BackupResult } from '@/lib/backup/backupNow'
import { supabase } from '@/lib/supabase'
import { useRestore } from './useRestore'

export function useBackupLogs() {
  const [logs, setLogs] = useState<BackupLogEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const result = await listBackupLogs(supabase)
      setLogs(result)
      setError(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat riwayat backup.'
      setError(msg)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listBackupLogs(supabase)
      .then((result) => {
        if (cancelled) return
        setLogs(result)
        setError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Gagal memuat riwayat backup.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { logs, error, load }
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
      const backup = await executeBackupNow(supabase)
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
