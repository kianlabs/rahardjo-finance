import { fetchMonthlyShiftLines } from '../data/monthlyRecap'
import type { MutationResult } from '../finance/api'
import { getMonthlyPurchaseRealizedByItem } from '../finance/monthlyPurchase'
import { YEAR_MONTH_REGEX } from '../finance/revenueModel'
import { blankToNull } from '../finance/schema'
import { buildMonthlySoldByItemMap } from '../monthly/dailyMatrix'
import { getMonthDateRange } from '../monthly/dateUtils'
import { supabase } from '../supabase'
import {
  applyDailySoldToWarehouseRows,
  filterWarehouseIncomingPurchases,
  mapWarehouseStockRow,
  requireNumber,
  roundWarehouseQty,
  warehouseStockInputSchema,
  type DailySoldOutEntry,
  type RawWarehouseStockRow,
  type WarehouseStockPageData,
  type WarehouseStockRow,
} from './warehouseStockModel'

export * from './warehouseStockModel'

interface DbError {
  message?: string
  code?: string
}

function formatWarehouseDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Item ini sudah memiliki catatan stok gudang untuk bulan tersebut. Silakan edit baris yang sudah ada.'
  }
  if (error?.code === '23503') {
    return 'Item Master Data yang dipilih tidak ditemukan.'
  }
  if (error?.code === '23514') {
    return 'Nilai stok gudang tidak valid: Barang Keluar dan Harga per Unit tidak boleh negatif.'
  }
  if (/row-level security|akses ditolak/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengelola data stok gudang.'
  }
  return message || fallback
}

async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatWarehouseDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

const WAREHOUSE_STOCK_SELECT =
  'id, period_month, item_id, opening_stock, stock_out, unit_price, expiry_date, supplier_name, notes, created_at, updated_at, items(code, name, units:base_unit_id(symbol, name), categories:category_id(name))'

const SYNC_BATCH_SIZE = 10

export async function listWarehouseStocks(yearMonth: string): Promise<{
  data: WarehouseStockPageData | null
  error: string | null
}> {
  if (!YEAR_MONTH_REGEX.test(yearMonth)) {
    return { data: null, error: 'Periode bulan tidak valid (format YYYY-MM).' }
  }

  const range = getMonthDateRange(yearMonth)
  const [stocksRes, realizedRes, shiftLinesRes] = await Promise.all([
    supabase
      .from('warehouse_stocks')
      .select(WAREHOUSE_STOCK_SELECT)
      .eq('period_month', range.startDate)
      .order('created_at', { ascending: false }),
    getMonthlyPurchaseRealizedByItem(yearMonth),
    fetchMonthlyShiftLines(range.startDate, range.endDateExclusive),
  ])

  if (stocksRes.error) {
    return {
      data: null,
      error: formatWarehouseDbError(stocksRes.error, 'Gagal memuat data stok gudang.'),
    }
  }
  if (realizedRes.error || !realizedRes.data) {
    return {
      data: null,
      error: realizedRes.error || 'Gagal memuat realisasi belanja bulanan.',
    }
  }
  if (shiftLinesRes.error || !shiftLinesRes.data) {
    return {
      data: null,
      error: shiftLinesRes.error || 'Gagal memuat data penjualan Daily Report.',
    }
  }

  const { warehouseIncoming, warehousePurchases, directToBarItems } =
    filterWarehouseIncomingPurchases(realizedRes.data)

  const soldByItem = buildMonthlySoldByItemMap(shiftLinesRes.data)

  const baseRows: WarehouseStockRow[] = []
  const trackedItemIds = new Set<string>()

  for (const raw of (stocksRes.data ?? []) as RawWarehouseStockRow[]) {
    const mapped = mapWarehouseStockRow(raw, warehouseIncoming)
    if (!mapped) {
      return { data: null, error: 'Data stok gudang dari database tidak bisa dibaca.' }
    }
    baseRows.push(mapped)
    trackedItemIds.add(mapped.itemId)
  }

  // Daily Report adalah satu sumber pemakaian (read model), bukan pengurangan stok kedua.
  const rows = applyDailySoldToWarehouseRows(baseRows, soldByItem)

  const incomingByItem: Record<string, number> = {}
  for (const [itemId, qty] of warehouseIncoming.entries()) {
    incomingByItem[itemId] = qty
  }

  const dailySoldByItem: Record<string, number> = {}
  for (const [itemId, qty] of soldByItem.entries()) {
    dailySoldByItem[itemId] = qty
  }

  const untrackedIncomingPurchases = warehousePurchases.filter(
    (purchase) => purchase.totalActualQty > 0 && !trackedItemIds.has(purchase.itemId),
  )

  return {
    data: {
      rows,
      incomingByItem,
      dailySoldByItem,
      directToBarPurchases: directToBarItems.filter((item) => item.totalActualQty > 0),
      untrackedIncomingPurchases,
    },
    error: null,
  }
}

export async function createWarehouseStock(input: unknown): Promise<MutationResult> {
  const parsed = warehouseStockInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data stok gudang tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const range = getMonthDateRange(parsed.data.periodMonth)
  const { error } = await supabase.from('warehouse_stocks').insert({
    period_month: range.startDate,
    item_id: parsed.data.itemId,
    opening_stock: parsed.data.openingStock,
    stock_out: parsed.data.stockOut,
    unit_price: parsed.data.unitPrice,
    expiry_date: blankToNull(parsed.data.expiryDate),
    supplier_name: blankToNull(parsed.data.supplierName),
    notes: blankToNull(parsed.data.notes),
    created_by: user.id,
    updated_by: user.id,
  })

  if (error) {
    return { success: false, error: formatWarehouseDbError(error, 'Gagal menyimpan stok gudang.') }
  }
  return { success: true, error: null }
}

export async function updateWarehouseStock(id: string, input: unknown): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID stok gudang tidak valid.' }
  const parsed = warehouseStockInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data stok gudang tidak valid.',
    }
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const range = getMonthDateRange(parsed.data.periodMonth)
  const { error } = await supabase
    .from('warehouse_stocks')
    .update({
      period_month: range.startDate,
      item_id: parsed.data.itemId,
      opening_stock: parsed.data.openingStock,
      stock_out: parsed.data.stockOut,
      unit_price: parsed.data.unitPrice,
      expiry_date: blankToNull(parsed.data.expiryDate),
      supplier_name: blankToNull(parsed.data.supplierName),
      notes: blankToNull(parsed.data.notes),
      updated_by: user.id,
    })
    .eq('id', id)

  if (error) {
    return { success: false, error: formatWarehouseDbError(error, 'Gagal memperbarui stok gudang.') }
  }
  return { success: true, error: null }
}

export async function deleteWarehouseStock(id: string): Promise<MutationResult> {
  if (!id) return { success: false, error: 'ID stok gudang tidak valid.' }
  const { error } = await supabase.from('warehouse_stocks').delete().eq('id', id)
  if (error) {
    return { success: false, error: formatWarehouseDbError(error, 'Gagal menghapus stok gudang.') }
  }
  return { success: true, error: null }
}

/**
 * Menyinkronkan Barang Keluar Gudang untuk periode bulan tertentu dari total Sold
 * Daily Report (disiapkan untuk integrasi Fase 4).
 */
export async function syncWarehouseStockOutFromDailySold(
  yearMonth: string,
  entries: DailySoldOutEntry[],
): Promise<MutationResult & { updatedCount: number }> {
  if (!YEAR_MONTH_REGEX.test(yearMonth)) {
    return { success: false, error: 'Periode bulan tidak valid (format YYYY-MM).', updatedCount: 0 }
  }

  const soldByItem = new Map<string, number>()
  for (const entry of entries) {
    if (!entry.itemId || !Number.isFinite(entry.soldQty) || entry.soldQty < 0) {
      return {
        success: false,
        error: 'Data Barang Keluar dari Daily Report tidak valid.',
        updatedCount: 0,
      }
    }
    soldByItem.set(entry.itemId, roundWarehouseQty(entry.soldQty))
  }

  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error, updatedCount: 0 }

  const range = getMonthDateRange(yearMonth)
  const { data: existingRows, error: existingError } = await supabase
    .from('warehouse_stocks')
    .select('item_id, stock_out')
    .eq('period_month', range.startDate)

  if (existingError) {
    return {
      success: false,
      error: formatWarehouseDbError(existingError, 'Gagal memuat daftar stok gudang bulan ini.'),
      updatedCount: 0,
    }
  }

  const existingOutByItem = new Map<string, number>()
  for (const row of existingRows ?? []) {
    const itemId = String(row.item_id)
    const currentOut = requireNumber(row.stock_out)
    existingOutByItem.set(itemId, currentOut === null ? 0 : roundWarehouseQty(currentOut))
  }

  const updates: Array<{ itemId: string; stockOut: number }> = []
  for (const [itemId, currentOut] of existingOutByItem.entries()) {
    const nextOut = soldByItem.get(itemId) ?? 0
    if (currentOut === nextOut) continue
    updates.push({ itemId, stockOut: nextOut })
  }

  let updatedCount = 0
  for (let i = 0; i < updates.length; i += SYNC_BATCH_SIZE) {
    const batch = updates.slice(i, i + SYNC_BATCH_SIZE)
    const results = await Promise.all(
      batch.map(({ itemId, stockOut }) =>
        supabase
          .from('warehouse_stocks')
          .update({ stock_out: stockOut, updated_by: user.id })
          .eq('period_month', range.startDate)
          .eq('item_id', itemId)
          .select('id'),
      ),
    )

    for (const { data, error } of results) {
      if (error) {
        return {
          success: false,
          error: formatWarehouseDbError(error, 'Gagal memperbarui Barang Keluar gudang.'),
          updatedCount,
        }
      }
      updatedCount += (data ?? []).length
    }
  }

  return { success: true, error: null, updatedCount }
}
