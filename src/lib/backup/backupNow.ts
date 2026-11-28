// Backup & restore Rahardjo Finance — versi 2 (G13–G17).
// Arsitektur: snapshot & restore lewat RPC SECURITY DEFINER
// (supabase/migrations/20261118000001_backup_restore.sql). Alasannya:
// SELECT * langsung dari frontend GAGAL di remote untuk tabel items dan
// inventory_movement_lines — migrasi 20261116000001 mencabut SELECT tingkat
// tabel dan hanya memberi hak pada kolom tertentu (default_unit_cost dan
// unit_cost_snapshot sengaja disembunyikan dari BARISTA). SELECT * sebagai
// authenticated ditolak 42501 (terverifikasi langsung ke remote 2026-11-18).
// RPC hanya bisa dipanggil ADMIN (get_current_user_role() = 'ADMIN'),
// pola yang sama dengan get_stock_valuation() / get_item_costs().

export interface BackupMetadata {
  version: '1.0'
  timestamp: string
  tableCounts: Record<string, number>
  totalRecords: number
}

export interface BackupPayload {
  metadata: BackupMetadata
  tables: Record<string, unknown[]>
}

// Daftar kanonik tabel bisnis yang dicadangkan — urut FK (induk dulu).
// HARUS sama dengan daftar di export_backup_data() / restore_backup().
// backup_logs sengaja tidak ikut dicadangkan (metadata, bukan data bisnis).
export const BACKUP_TABLES = [
  'profiles',
  'categories',
  'units',
  'vendors',
  'storage_locations',
  'shifts',
  'items',
  'item_unit_conversions',
  'goods_receipts',
  'goods_receipt_lines',
  'inventory_movements',
  'inventory_movement_lines',
  'shift_reports',
  'shift_report_lines',
  'shift_transfer_allocations',
  'shift_revenues',
  'stocktakes',
  'stocktake_lines',
  'shift_report_corrections',
  'expense_categories',
  'expenses',
  'budget_periods',
  'budget_lines',
  'purchases',
  'purchase_lines',
  'payments',
  'application_settings',
  'shift_report_deletions',
  'monthly_revenues',
  'monthly_purchases',
  'warehouse_stocks',
  'daily_financial_recaps',
  'monthly_incentives',
] as const

export type BackupTable = (typeof BACKUP_TABLES)[number]

export interface BackupResult {
  filename: string
  payload: BackupPayload
  jsonString: string
  totalRecords: number
  tableCounts: Record<string, number>
}

export interface BackupLogEntry {
  id: string
  createdAt: string
  action: 'backup' | 'restore'
  filename: string | null
  tableCounts: Record<string, number>
  totalRecords: number
  status: 'success' | 'failed'
  errorMessage: string | null
}

export interface RestoreSummary {
  restored: Record<string, number>
  skipped: Record<string, number>
  totalRestored: number
  totalSkipped: number
}

export interface SupabaseRpcClient {
  rpc: (
    fn: string,
    params?: Record<string, unknown>
  ) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>
}

export interface SupabaseLogsClient {
  from: (table: string) => {
    select: (columns?: string) => {
      order: (
        column: string,
        options: { ascending: boolean }
      ) => {
        limit: (count: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>
      }
    }
  }
}

export interface ExecuteBackupOptions {
  download?: boolean
  filename?: string
  timestamp?: string
}

/** Pesan saat RPC backup/restore belum ada di database remote. */
export const RPC_NOT_APPLIED_MESSAGE =
  'Fungsi backup belum diterapkan di database. Hubungi administrator sistem untuk menjalankan migrasi backup di Supabase.'

function isRpcMissingError(error: { message: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  if (error.code === 'PGRST202' || error.code === 'PGRST205') return true
  return (
    error.message.includes('Could not find the function') ||
    error.message.includes('Could not find the table')
  )
}

/**
 * Formats a clean, versioned JSON backup payload object with metadata.
 */
export function createBackupPayload(
  data: Record<string, unknown[]>,
  timestamp?: string
): string {
  const tableCounts: Record<string, number> = {}
  let totalRecords = 0

  for (const [table, rows] of Object.entries(data)) {
    const count = Array.isArray(rows) ? rows.length : 0
    tableCounts[table] = count
    totalRecords += count
  }

  const payload: BackupPayload = {
    metadata: {
      version: '1.0',
      timestamp: timestamp ?? new Date().toISOString(),
      tableCounts,
      totalRecords,
    },
    tables: data,
  }

  return JSON.stringify(payload, null, 2)
}

/**
 * Triggers a browser file download with the given filename and JSON content.
 */
export function downloadBackupJson(filename: string, content: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Backup Now lewat RPC export_backup_data (ADMIN-only). Mengembalikan hasil
 * cadangan dan mengunduh file JSON bila download tidak dimatikan.
 * RPC juga mencatat baris ke backup_logs (status success).
 */
export async function executeBackupNow(
  supabaseClient: SupabaseRpcClient,
  options?: ExecuteBackupOptions
): Promise<BackupResult> {
  const { data, error } = await supabaseClient.rpc('export_backup_data')

  if (error) {
    if (isRpcMissingError(error)) {
      throw new Error(RPC_NOT_APPLIED_MESSAGE)
    }
    throw new Error(`Gagal mencadangkan data: ${error.message}`)
  }

  const tablesData = (data ?? {}) as Record<string, unknown[]>
  const timestamp = options?.timestamp ?? new Date().toISOString()
  const jsonString = createBackupPayload(tablesData, timestamp)
  const payload = JSON.parse(jsonString) as BackupPayload

  const dateFormatted = timestamp.slice(0, 19).replace(/[:T]/g, '-')
  const filename = options?.filename ?? `rahardjo-finance-backup-${dateFormatted}.json`

  if (options?.download !== false) {
    downloadBackupJson(filename, jsonString)
  }

  return {
    filename,
    payload,
    jsonString,
    totalRecords: payload.metadata.totalRecords,
    tableCounts: payload.metadata.tableCounts,
  }
}

export type ValidateBackupPayloadResult =
  | { ok: true; payload: BackupPayload }
  | { ok: false; error: string }

/**
 * Validasi file backup sebelum restore (murni, bisa dites tanpa database).
 * Menolak: bukan objek, versi bukan 1.0, "tables" bukan objek, ada tabel
 * yang tidak dikenal, ada tabel wajib yang hilang, atau isi tabel bukan array.
 */
export function validateBackupPayload(payload: unknown): ValidateBackupPayloadResult {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'File backup tidak valid: harus berupa objek JSON.' }
  }
  const obj = payload as Record<string, unknown>

  const metadata = obj.metadata as Record<string, unknown> | undefined
  if (!metadata || metadata.version !== '1.0') {
    return { ok: false, error: 'Versi file backup tidak didukung (harus 1.0).' }
  }

  const tables = obj.tables as Record<string, unknown> | undefined
  if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
    return { ok: false, error: 'File backup tidak valid: "tables" harus berupa objek.' }
  }

  const unknownTables = Object.keys(tables).filter(
    (t) => !(BACKUP_TABLES as readonly string[]).includes(t)
  )
  if (unknownTables.length > 0) {
    return {
      ok: false,
      error: `File backup memuat tabel yang tidak dikenal: ${unknownTables.join(', ')}.`,
    }
  }

  const missingTables = BACKUP_TABLES.filter((t) => !(t in tables))
  if (missingTables.length > 0) {
    return {
      ok: false,
      error: `File backup tidak lengkap: tabel berikut hilang: ${missingTables.join(', ')}.`,
    }
  }

  for (const table of BACKUP_TABLES) {
    const rows = tables[table]
    if (!Array.isArray(rows)) {
      return { ok: false, error: `File backup tidak valid: tabel ${table} harus berupa array.` }
    }
    if (rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
      return { ok: false, error: `File backup tidak valid: baris tabel ${table} harus berupa objek.` }
    }
  }

  return { ok: true, payload: payload as BackupPayload }
}

/**
 * Restore dari isi file backup JSON (string). Validasi dulu di client, lalu
 * panggil RPC restore_backup (ADMIN-only, atomik: gagal = tidak ada yang
 * berubah). Mengembalikan ringkasan {restored, skipped, totalRestored,
 * totalSkipped}.
 */
export async function executeRestore(
  supabaseClient: SupabaseRpcClient,
  jsonString: string
): Promise<RestoreSummary> {
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonString) as unknown
  } catch {
    throw new Error('File backup tidak valid: bukan JSON yang benar.')
  }

  const validation = validateBackupPayload(parsed)
  if (!validation.ok) {
    throw new Error(validation.error)
  }

  const { data, error } = await supabaseClient.rpc('restore_backup', {
    p_payload: validation.payload,
  })

  if (error) {
    if (isRpcMissingError(error)) {
      throw new Error(RPC_NOT_APPLIED_MESSAGE)
    }
    throw new Error(`Gagal memulihkan data: ${error.message}`)
  }

  const summary = (data ?? {}) as Record<string, unknown>
  return {
    restored: (summary.restored as Record<string, number>) ?? {},
    skipped: (summary.skipped as Record<string, number>) ?? {},
    totalRestored: Number(summary.total_restored ?? 0),
    totalSkipped: Number(summary.total_skipped ?? 0),
  }
}

/**
 * Muat riwayat backup/restore dari tabel backup_logs (ADMIN saja).
 */
export async function listBackupLogs(
  supabaseClient: SupabaseLogsClient,
  limit = 20
): Promise<BackupLogEntry[]> {
  const { data, error } = await supabaseClient
    .from('backup_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    if (isRpcMissingError(error)) {
      throw new Error(RPC_NOT_APPLIED_MESSAGE)
    }
    throw new Error(`Gagal memuat riwayat backup: ${error.message}`)
  }

  const rows = (Array.isArray(data) ? data : []) as Record<string, unknown>[]
  return rows.map((row) => ({
    id: typeof row.id === 'string' ? row.id : '',
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    action: row.action === 'restore' ? 'restore' : 'backup',
    filename: typeof row.filename === 'string' ? row.filename : null,
    tableCounts: (row.table_counts as Record<string, number>) ?? {},
    totalRecords: Number(row.total_records ?? 0),
    status: row.status === 'failed' ? 'failed' : 'success',
    errorMessage: typeof row.error_message === 'string' ? row.error_message : null,
  }))
}
