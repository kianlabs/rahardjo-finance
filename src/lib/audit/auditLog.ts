export type MovementType =
  | 'OPENING_BALANCE'
  | 'GOODS_RECEIVING'
  | 'GOODS_RECEIPT_REVERSAL'
  | 'INTERNAL_TRANSFER'
  | 'SOLD_CONSUMPTION'
  | 'CALIBRATION'
  | 'WASTE'
  | 'EXPIRED'
  | 'STOCKTAKE_ADJUSTMENT'

export type ReferenceType =
  | 'GOODS_RECEIPT'
  | 'SHIFT_REPORT'
  | 'INTERNAL_TRANSFER'
  | 'STOCKTAKE'
  | 'MANUAL_ADJUSTMENT'

export interface AuditLineItem {
  id: string
  itemId: string
  itemCode?: string
  itemName?: string
  quantity: number
  unitSymbol?: string
  baseQuantity: number
  unitCostSnapshot: number
}

export interface AuditRecord {
  id: string
  movementNumber: string
  movementType: MovementType | string
  movementTypeLabel: string
  referenceType: ReferenceType | string | null
  referenceTypeLabel: string
  referenceId: string | null
  fromLocationId: string | null
  toLocationId: string | null
  notes: string | null
  occurredAt: string
  createdAt: string
  formattedDate: string
  linesCount: number
  lines: AuditLineItem[]
  itemsSummary: string
}

export interface AuditTrailResult {
  data: AuditRecord[] | null
  error: string | null
}

export interface FetchAuditTrailOptions {
  limit?: number
  movementType?: string
}

export const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  OPENING_BALANCE: 'Saldo Awal',
  GOODS_RECEIVING: 'Penerimaan Barang',
  GOODS_RECEIPT_REVERSAL: 'Pembatalan Penerimaan',
  INTERNAL_TRANSFER: 'Transfer Antar Lokasi',
  SOLD_CONSUMPTION: 'Konsumsi Terjual',
  CALIBRATION: 'Kalibrasi Mesin',
  WASTE: 'Waste / Terbuang',
  EXPIRED: 'Kedaluwarsa',
  STOCKTAKE_ADJUSTMENT: 'Penyesuaian Opname',
}

export const REFERENCE_TYPE_LABELS: Record<string, string> = {
  GOODS_RECEIPT: 'Penerimaan Barang (GR)',
  SHIFT_REPORT: 'Laporan Shift',
  INTERNAL_TRANSFER: 'Transfer Antar Lokasi',
  STOCKTAKE: 'Stock Opname',
  MANUAL_ADJUSTMENT: 'Penyesuaian Manual',
}

/**
 * Formats database movement_type to Indonesian human-readable label.
 */
export function formatMovementType(type: string): string {
  if (!type) return 'Tidak Diketahui'
  return MOVEMENT_TYPE_LABELS[type] || type
}

/**
 * Formats database reference_type to Indonesian human-readable label.
 */
export function formatReferenceType(type: string | null | undefined): string {
  if (!type) return '-'
  return REFERENCE_TYPE_LABELS[type] || type
}

/**
 * Badge style mapping for movement types in UI.
 */
export function formatMovementBadge(type: string): { bg: string; text: string; border: string } {
  switch (type) {
    case 'GOODS_RECEIVING':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' }
    case 'SOLD_CONSUMPTION':
      return { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' }
    case 'INTERNAL_TRANSFER':
      return { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' }
    case 'CALIBRATION':
      return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' }
    case 'WASTE':
    case 'EXPIRED':
    case 'GOODS_RECEIPT_REVERSAL':
      return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }
    case 'STOCKTAKE_ADJUSTMENT':
      return { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' }
    case 'OPENING_BALANCE':
    default:
      return { bg: 'bg-coffee-50', text: 'text-coffee-700', border: 'border-coffee-200' }
  }
}

/**
 * Formats ISO timestamp to Indonesian readable datetime string.
 */
export function formatAuditTimestamp(dateStr: string): string {
  if (!dateStr) return '-'
  try {
    const date = new Date(dateStr)
    if (isNaN(date.getTime())) return dateStr
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return dateStr
  }
}

/**
 * Formats a short summary string of the movement lines for quick display.
 */
export function formatAuditLinesSummary(lines: AuditLineItem[]): string {
  if (!lines || lines.length === 0) return '-'
  const parts = lines.map((line) => {
    const name = line.itemName || line.itemCode || 'Item'
    const unit = line.unitSymbol ? ` ${line.unitSymbol}` : ''
    return `${name} (${line.quantity}${unit})`
  })
  return parts.join(', ')
}

/**
 * Maps raw database movement record into strongly typed AuditRecord.
 */
export function mapDbRecordToAuditRecord(raw: unknown): AuditRecord {
  const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>

  const rawLines = Array.isArray(row.inventory_movement_lines)
    ? row.inventory_movement_lines
    : Array.isArray(row.lines)
      ? row.lines
      : []

  const lines: AuditLineItem[] = rawLines.map((l: unknown) => {
    const line = (l && typeof l === 'object' ? l : {}) as Record<string, unknown>
    const item = (line.items || line.item) as Record<string, unknown> | undefined
    const unit = (line.units || line.unit) as Record<string, unknown> | undefined
    return {
      id: typeof line.id === 'string' ? line.id : '',
      itemId: typeof line.item_id === 'string' ? line.item_id : '',
      itemCode: typeof item?.code === 'string' ? item.code : undefined,
      itemName: typeof item?.name === 'string' ? item.name : undefined,
      quantity: Number(line.quantity) || 0,
      unitSymbol: typeof unit?.symbol === 'string' ? unit.symbol : undefined,
      baseQuantity: Number(line.base_quantity) || 0,
      unitCostSnapshot: Number(line.unit_cost_snapshot) || 0,
    }
  })

  const movementType = typeof row.movement_type === 'string' ? row.movement_type : ''
  const referenceType = typeof row.reference_type === 'string' ? row.reference_type : null
  const occurredAt =
    typeof row.occurred_at === 'string'
      ? row.occurred_at
      : typeof row.created_at === 'string'
        ? row.created_at
        : ''
  const createdAt = typeof row.created_at === 'string' ? row.created_at : ''

  return {
    id: typeof row.id === 'string' ? row.id : '',
    movementNumber: typeof row.movement_number === 'string' ? row.movement_number : '-',
    movementType,
    movementTypeLabel: formatMovementType(movementType),
    referenceType,
    referenceTypeLabel: formatReferenceType(referenceType),
    referenceId: typeof row.reference_id === 'string' ? row.reference_id : null,
    fromLocationId: typeof row.from_location_id === 'string' ? row.from_location_id : null,
    toLocationId: typeof row.to_location_id === 'string' ? row.to_location_id : null,
    notes: typeof row.notes === 'string' ? row.notes : null,
    occurredAt,
    createdAt,
    formattedDate: formatAuditTimestamp(createdAt || occurredAt),
    linesCount: lines.length,
    lines,
    itemsSummary: formatAuditLinesSummary(lines),
  }
}

export const AUDIT_SELECT_COLUMNS = `
  id,
  movement_number,
  movement_type,
  reference_type,
  reference_id,
  from_location_id,
  to_location_id,
  notes,
  occurred_at,
  created_at,
  inventory_movement_lines (
    id,
    item_id,
    quantity,
    unit_id,
    base_quantity,
    unit_cost_snapshot,
    items (
      id,
      code,
      name
    ),
    units (
      id,
      symbol,
      name
    )
  )
`.replace(/\s+/g, ' ').trim()

export interface SupabaseAuditClient {
  from: (table: string) => {
    select: (columns: string) => {
      order: (
        column: string,
        options: { ascending: boolean }
      ) => {
        limit: (count: number) => PromiseLike<{ data: unknown; error: { message: string } | null }> & {
          eq?: (col: string, val: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>
        }
      }
    }
  }
}

/**
 * Fetches recent audit trail movements with line details from Supabase.
 */
export async function fetchAuditTrail(
  supabaseClient: unknown,
  options?: FetchAuditTrailOptions
): Promise<AuditTrailResult> {
  try {
    const client = supabaseClient as SupabaseAuditClient
    const limit = options?.limit ?? 50
    const queryBuilder = client
      .from('inventory_movements')
      .select(AUDIT_SELECT_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(limit)

    const query =
      options?.movementType && typeof queryBuilder.eq === 'function'
        ? queryBuilder.eq('movement_type', options.movementType)
        : queryBuilder

    const { data, error } = await query

    if (error) {
      return { data: null, error: `Gagal memuat audit log: ${error.message}` }
    }

    const records = (Array.isArray(data) ? data : []).map(mapDbRecordToAuditRecord)
    return { data: records, error: null }
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memuat data audit log.'
    return {
      data: null,
      error: msg,
    }
  }
}
