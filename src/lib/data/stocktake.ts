import { supabase } from '../supabase'
import { stocktakeInputSchema } from '../warehouse/stocktakeSchema'

export interface StocktakeSummary {
  id: string
  locationName: string
  countedOn: string
  status: string
  reason: string
  lineCount: number
  postedAt: string | null
}

export interface StocktakeLocationOption {
  id: string
  code: string
  name: string
}

export interface StocktakeBalanceOption {
  itemId: string
  itemCode: string
  itemName: string
  baseUnit: string
  locationId: string
  systemQty: string
}

export interface StocktakeNegativeStock {
  locationId: string
  itemName: string
}

export interface StocktakeFormOptions {
  locations: StocktakeLocationOption[]
  balances: StocktakeBalanceOption[]
  negativeStocks: StocktakeNegativeStock[]
}

export interface StocktakeListResult {
  data: StocktakeSummary[] | null
  error: string | null
}

export interface StocktakeOptionsResult {
  data: StocktakeFormOptions | null
  error: string | null
}

export interface StocktakeMutationResult {
  success: boolean
  error: string | null
  stocktakeId?: string
}

interface DbError {
  message?: string
  code?: string
}

interface StocktakeListRow {
  id: string
  counted_on: string
  status: string
  reason: string
  posted_at: string | null
  storage_locations: { name: string } | { name: string }[] | null
  stocktake_lines: { id: string }[] | null
}

const STOCKTAKE_LIST_COLS =
  'id, counted_on, status, reason, posted_at, storage_locations(name), stocktake_lines(id)'

function formatDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Item tidak boleh dihitung dua kali dalam satu stok opname.'
  }
  if (error?.code === '23514') {
    return message || 'Kuantitas hitung tidak boleh negatif.'
  }
  if (error?.code === '23503') {
    return 'Lokasi atau item yang dipilih tidak ditemukan.'
  }
  if (/row-level security/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengubah stok opname.'
  }
  return message || fallback
}

function locationName(locations: StocktakeListRow['storage_locations']): string {
  if (Array.isArray(locations)) return locations[0]?.name || 'Lokasi'
  return locations?.name || 'Lokasi'
}

function qtyText(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return String(value)
  }
  if (typeof value === 'string' && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
    return value
  }
  return null
}

function sameQty(left: string, right: string): boolean {
  const a = Number(left)
  const b = Number(right)
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-9
}

export async function listStocktakes(postedOnly: boolean): Promise<StocktakeListResult> {
  try {
    let query = supabase.from('stocktakes').select(STOCKTAKE_LIST_COLS).order('counted_on', { ascending: false }).limit(30)
    if (postedOnly) {
      query = query.eq('status', 'POSTED')
    }

    const { data, error } = await query
    if (error) {
      return { data: null, error: formatDbError(error, 'Gagal memuat daftar stok opname.') }
    }

    const rows = (data || []) as unknown as StocktakeListRow[]
    return {
      data: rows.map((row) => ({
        id: row.id,
        locationName: locationName(row.storage_locations),
        countedOn: row.counted_on,
        status: row.status,
        reason: row.reason,
        lineCount: row.stocktake_lines?.length ?? 0,
        postedAt: row.posted_at,
      })),
      error: null,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memuat stok opname.'
    return { data: null, error: message }
  }
}

export async function fetchStocktakeFormOptions(): Promise<StocktakeOptionsResult> {
  try {
    const [locationsRes, balancesRes] = await Promise.all([
      supabase.from('storage_locations').select('id, code, name').eq('is_active', true).order('name', { ascending: true }),
      supabase
        .from('v_stock_balances')
        .select('item_id, item_code, item_name, base_unit, location_id, stock_on_hand')
        .order('item_name', { ascending: true }),
    ])

    if (locationsRes.error) {
      return { data: null, error: formatDbError(locationsRes.error, 'Gagal memuat lokasi.') }
    }
    if (balancesRes.error) {
      return { data: null, error: formatDbError(balancesRes.error, 'Gagal memuat saldo stok.') }
    }

    const balances: StocktakeBalanceOption[] = []
    const negativeStocks: StocktakeNegativeStock[] = []
    for (const row of balancesRes.data || []) {
      const raw = typeof row.stock_on_hand === 'number' ? row.stock_on_hand : Number(row.stock_on_hand)
      if (Number.isFinite(raw) && raw < 0) {
        negativeStocks.push({ locationId: row.location_id, itemName: row.item_name })
        continue
      }
      const systemQty = qtyText(row.stock_on_hand)
      if (!systemQty) continue
      balances.push({
        itemId: row.item_id,
        itemCode: row.item_code,
        itemName: row.item_name,
        baseUnit: row.base_unit,
        locationId: row.location_id,
        systemQty,
      })
    }

    return {
      data: {
        locations: (locationsRes.data || []) as StocktakeLocationOption[],
        balances,
        negativeStocks,
      },
      error: null,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memuat form stok opname.'
    return { data: null, error: message }
  }
}

export async function createDraftStocktake(input: unknown): Promise<StocktakeMutationResult> {
  const parsed = stocktakeInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Data stok opname tidak valid.' }
  }

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      return { success: false, error: formatDbError(userError, 'Akses ditolak: pengguna belum login.') }
    }

    const { data: balanceRows, error: balanceError } = await supabase
      .from('v_stock_balances')
      .select('item_id, stock_on_hand')
      .eq('location_id', parsed.data.locationId)
      .in(
        'item_id',
        parsed.data.lines.map((line) => line.itemId)
      )

    if (balanceError) {
      return { success: false, error: formatDbError(balanceError, 'Gagal memuat saldo sistem.') }
    }

    const serverQty = new Map<string, string>()
    for (const row of balanceRows || []) {
      const qty = qtyText(row.stock_on_hand)
      if (qty) serverQty.set(row.item_id, qty)
    }

    const lineRows = []
    for (const line of parsed.data.lines) {
      const actual = serverQty.get(line.itemId)
      if (!actual) {
        return {
          success: false,
          error: 'Stok sistem tidak ditemukan atau negatif. Kebijakan stok negatif belum ditetapkan. Muat ulang hitungan.',
        }
      }
      if (!sameQty(actual, line.systemQty)) {
        return {
          success: false,
          error: 'Kuantitas sistem berubah. Muat ulang hitungan sebelum menyimpan draf.',
        }
      }
      lineRows.push({
        item_id: line.itemId,
        system_qty: actual,
        counted_qty: line.countedQty,
      })
    }

    const { data: stocktake, error: stocktakeError } = await supabase
      .from('stocktakes')
      .insert({
        location_id: parsed.data.locationId,
        counted_on: parsed.data.countedOn,
        status: 'DRAFT',
        reason: parsed.data.reason,
        created_by: userData.user.id,
      })
      .select('id')
      .single()

    if (stocktakeError || !stocktake) {
      return { success: false, error: formatDbError(stocktakeError, 'Gagal menyimpan draf stok opname.') }
    }

    const { error: linesError } = await supabase.from('stocktake_lines').insert(
      lineRows.map((line) => ({
        ...line,
        stocktake_id: stocktake.id,
      }))
    )

    if (linesError) {
      return {
        success: false,
        error: formatDbError(
          linesError,
          'Gagal menyimpan rincian stok opname. Draf tanpa baris tidak dapat diposting.'
        ),
        stocktakeId: stocktake.id,
      }
    }

    return { success: true, error: null, stocktakeId: stocktake.id }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat menyimpan stok opname.'
    return { success: false, error: message }
  }
}

export async function postStocktake(stocktakeId: string): Promise<StocktakeMutationResult> {
  if (!stocktakeId) {
    return { success: false, error: 'Stok opname tidak ditemukan.' }
  }

  try {
    const { error } = await supabase.rpc('post_stocktake', { p_stocktake_id: stocktakeId })
    if (error) {
      return { success: false, error: formatDbError(error, 'Gagal memposting stok opname.') }
    }
    return { success: true, error: null, stocktakeId }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat memposting stok opname.'
    return { success: false, error: message }
  }
}

export async function deleteStocktake(stocktakeId: string): Promise<StocktakeMutationResult> {
  if (!stocktakeId) {
    return { success: false, error: 'Stok opname tidak ditemukan.' }
  }

  try {
    const { error: lineError } = await supabase
      .from('stocktake_lines')
      .delete()
      .eq('stocktake_id', stocktakeId)
    if (lineError) {
      return { success: false, error: formatDbError(lineError, 'Gagal menghapus rincian stok opname.') }
    }
    const { error } = await supabase
      .from('stocktakes')
      .delete()
      .eq('id', stocktakeId)
      .eq('status', 'DRAFT')
    if (error) {
      return { success: false, error: formatDbError(error, 'Gagal menghapus draf stok opname.') }
    }
    return { success: true, error: null, stocktakeId }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat menghapus stok opname.'
    return { success: false, error: message }
  }
}
