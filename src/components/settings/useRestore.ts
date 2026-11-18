import { useState, type ChangeEvent } from 'react'

import { executeRestore, validateBackupPayload, type RestoreSummary } from '@/lib/backup/backupNow'
import { supabase } from '@/lib/supabase'

export interface RestorePreview {
  timestamp: string
  totalRecords: number
  tableCounts: Record<string, number>
}

// BR-018: ADMIN-only, konfirmasi eksplisit, tercatat di backup_logs.
export function useRestore(onDone: () => void) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [json, setJson] = useState<string | null>(null)
  const [preview, setPreview] = useState<RestorePreview | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const [summary, setSummary] = useState<RestoreSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Parse + validate the file and show a preview before any confirmation.
  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setSummary(null)
    setError(null)
    setConfirmed(false)
    if (!file) {
      setFileName(null)
      setJson(null)
      setPreview(null)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      setFileName(file.name)
      setJson(text)
      try {
        const parsed: unknown = JSON.parse(text)
        const validation = validateBackupPayload(parsed)
        if (!validation.ok) {
          setPreview(null)
          setError(validation.error)
          return
        }
        setPreview({
          timestamp: validation.payload.metadata.timestamp,
          totalRecords: validation.payload.metadata.totalRecords,
          tableCounts: validation.payload.metadata.tableCounts,
        })
      } catch {
        setPreview(null)
        setError('File backup tidak valid: bukan JSON yang benar.')
      }
    }
    reader.onerror = () => {
      setError('Gagal membaca file backup.')
    }
    reader.readAsText(file)
  }

  // Runs only after the checkbox is ticked and the AlertDialog is confirmed.
  const restoreNow = async () => {
    if (!json || !confirmed) return
    setIsRestoring(true)
    setError(null)
    setSummary(null)
    try {
      const result = await executeRestore(supabase, json)
      setSummary(result)
      setConfirmed(false)
      onDone()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memulihkan data.'
      setError(msg)
    } finally {
      setIsRestoring(false)
    }
  }

  return { fileName, preview, confirmed, setConfirmed, isRestoring, summary, error, selectFile, restoreNow }
}
