import { supabase } from '../supabase'
import { transferInputSchema } from '../warehouse/transferSchema'
import type { RawStockBalance, RawStockValuation } from '../warehouse/mapStock'

export type StockBalanceRow = RawStockBalance
export type StockValuationRow = RawStockValuation

export interface ItemBaseUnitRow {
  id: string
  base_unit_id: string
}

export interface WarehouseDataResult {
  balances: StockBalanceRow[]
  itemUnits: Record<string, string>
  valuations?: StockValuationRow[]
}

export interface WarehouseResponse {
  data: WarehouseDataResult | null
  error: string | null
}

export interface TransferStockParams {
  itemId: string
  quantity: number
  unitId: string
  notes?: string
}

export interface TransferResponse {
  success: boolean
  error: string | null
}

const STOCK_COLS = 'item_id, item_code, item_name, category_name, base_unit, location_id, location_code, location_name, stock_on_hand, min_stock_alert, stock_status'

export async function fetchWarehouseStock(showCosts: boolean): Promise<WarehouseResponse> {
  try {
    const balancesQ = supabase.from('v_stock_balances').select(STOCK_COLS)
    const itemsQ = supabase.from('items').select('id, base_unit_id')
    const [balancesRes, itemsRes] = await Promise.all([balancesQ, itemsQ])

    if (balancesRes.error) {
      return { data: null, error: `Gagal memuat saldo stok: ${balancesRes.error.message}` }
    }
    if (itemsRes.error) {
      return { data: null, error: `Gagal memuat unit item: ${itemsRes.error.message}` }
    }

    const itemUnits: Record<string, string> = {}
    for (const item of (itemsRes.data || []) as ItemBaseUnitRow[]) {
      itemUnits[item.id] = item.base_unit_id
    }

    let valuations: StockValuationRow[] | undefined
    if (showCosts) {
      const valRes = await supabase.rpc('get_stock_valuation')
      if (valRes.error) {
        return { data: null, error: `Gagal memuat valuasi stok: ${valRes.error.message}` }
      }
      valuations = (valRes.data || []) as StockValuationRow[]
    }

    return {
      data: { balances: (balancesRes.data || []) as StockBalanceRow[], itemUnits, valuations },
      error: null,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memuat data stok'
    return { data: null, error: message }
  }
}

export async function transferWarehouseStock(
  params: TransferStockParams
): Promise<TransferResponse> {
  const parsed = transferInputSchema.safeParse({
    itemId: params.itemId,
    quantity: params.quantity,
    notes: params.notes,
  })

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Data transfer tidak valid' }
  }
  if (!params.unitId) {
    return { success: false, error: 'Satuan dasar item tidak ditemukan. Hubungi administrator.' }
  }

  try {
    const { data, error } = await supabase.rpc('execute_internal_transfer', {
      p_item_id: params.itemId,
      p_quantity: params.quantity,
      p_unit_id: params.unitId,
      p_from_loc_code: 'WH_MAIN',
      p_to_loc_code: 'BAR_OPS',
      p_notes: params.notes?.trim() || null,
    })

    if (error) return { success: false, error: error.message || 'Gagal mengeksekusi transfer dari database' }
    if (data && typeof data === 'object' && 'error' in data && (data as { error: string }).error) {
      return { success: false, error: String((data as { error: string }).error) }
    }

    return { success: true, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat transfer'
    return { success: false, error: message }
  }
}
