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

export const BACKUP_TABLES = [
  'items',
  'categories',
  'units',
  'storage_locations',
  'shift_reports',
  'inventory_movements',
  'expenses',
] as const

export type BackupTable = (typeof BACKUP_TABLES)[number]

export interface BackupResult {
  filename: string
  payload: BackupPayload
  jsonString: string
  totalRecords: number
  tableCounts: Record<string, number>
}

export interface SupabaseLikeClient {
  from: (table: string) => {
    select: (columns?: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>
  }
}

export interface ExecuteBackupOptions {
  download?: boolean
  filename?: string
  timestamp?: string
  tables?: readonly string[]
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
 * Fetches records from specified tables and packages into a downloadable backup file.
 */
export async function executeBackupNow(
  supabaseClient: SupabaseLikeClient,
  options?: ExecuteBackupOptions
): Promise<BackupResult> {
  const tablesToFetch = options?.tables ?? BACKUP_TABLES
  const tablesData: Record<string, unknown[]> = {}

  for (const table of tablesToFetch) {
    const { data, error } = await supabaseClient.from(table).select('*')
    if (error) {
      throw new Error(`Gagal mencadangkan tabel ${table}: ${error.message}`)
    }
    tablesData[table] = Array.isArray(data) ? (data as unknown[]) : []
  }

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
