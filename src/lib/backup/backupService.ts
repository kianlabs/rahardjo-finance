import { supabase } from '@/lib/supabase'
import {
  executeBackupNow as executeBackupNowWithClient,
  executeRestore as executeRestoreWithClient,
  listBackupLogs as listBackupLogsWithClient,
  type BackupLogEntry,
  type BackupResult,
  type ExecuteBackupOptions,
  type RestoreSummary,
} from './backupNow'

export const listBackupLogs = (limit?: number): Promise<BackupLogEntry[]> =>
  listBackupLogsWithClient(supabase, limit)

export const executeBackupNow = (options?: ExecuteBackupOptions): Promise<BackupResult> =>
  executeBackupNowWithClient(supabase, options)

export const executeRestore = (jsonString: string): Promise<RestoreSummary> =>
  executeRestoreWithClient(supabase, jsonString)
