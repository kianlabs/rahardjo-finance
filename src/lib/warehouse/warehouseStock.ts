import { z } from 'zod'

import type { MutationResult } from '../finance/api'
import { fetchMonthlyShiftLines } from '../data/monthlyRecap'
import { readNumeric } from '../finance/money'
import {
  getMonthlyPurchaseRealizedByItem,
  type MonthlyPurchaseReceiptSummary,
} from '../finance/monthlyPurchase'
import { periodDateToYearMonth, YEAR_MONTH_REGEX } from '../finance/revenue'
import { blankToNull } from '../finance/schema'
import { buildMonthlySoldByItemMap } from '../monthly/dailyMatrix'
import { getMonthDateRange } from '../monthly/dateUtils'
import { supabase } from '../supabase'

export const WAREHOUSE_RESTOCK_THRESHOLD = 2

const MAX_AMOUNT = 999999999999.99
const MAX_QTY = 99999999999.999
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

const ICE_PATTERNS = [/\bes\s*batu\b/i, /\bice\s*cube/i]
const FRUIT_PATTERNS = [/\bbuah\b/i, /\bfruit\b/i]
const PROCESSED_FRUIT_EXCLUSION =
  /\b(sirup|syrup|teh|tea|powder|bubuk|jam|selai|sauce|saus|puree|purée)\b/i

function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 99
  const text = value.toString().toLowerCase()
  if (text.includes('e')) return 99
  const fraction = text.split('.')[1]
  return fraction ? fraction.length : 0
}

function signedQuantitySchema(label: string) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => Number.isFinite(value), { message: `${label} harus berupa angka` })
    .refine((value) => Math.abs(value) <= MAX_QTY, { message: `${label} melebihi batas maksimal` })
    .refine((value) => decimalPlaces(value) <= 3, {
      message: `${label} maksimal 3 angka di belakang koma`,
    })
}

function nonNegativeQuantitySchema(label: string) {
  return signedQuantitySchema(label).refine((value) => value >= 0, {
    message: `${label} tidak boleh negatif`,
  })
}

function moneyFieldSchema(label: string) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => Number.isFinite(value), { message: `${label} harus berupa angka` })
    .refine((value) => value >= 0, { message: `${label} tidak boleh negatif` })
    .refine((value) => value <= MAX_AMOUNT, { message: `${label} melebihi batas maksimal` })
    .refine((value) => decimalPlaces(value) <= 2, {
      message: `${label} maksimal 2 angka di belakang koma`,
    })
}

const optionalShortText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .optional()
    .or(z.literal(''))

export const warehouseStockInputSchema = z.object({
  periodMonth: z.string().regex(YEAR_MONTH_REGEX, 'Periode bulan tidak valid (format YYYY-MM)'),
  itemId: z.string().uuid('Pilih item dari Master Data'),
  openingStock: signedQuantitySchema('Stok Awal'),
  stockOut: nonNegativeQuantitySchema('Barang Keluar'),
  unitPrice: moneyFieldSchema('Harga per Unit').nullable(),
  expiryDate: z
    .string()
    .trim()
    .refine((value) => value === '' || ISO_DATE_REGEX.test(value), {
      message: 'Tanggal kadaluarsa tidak valid',
    })
    .optional()
    .or(z.literal('')),
  supplierName: optionalShortText(120, 'Nama Pemasok'),
  notes: optionalShortText(500, 'Catatan'),
})

export type WarehouseStockInput = z.infer<typeof warehouseStockInputSchema>

export type WarehouseStockStatus = 'aman' | 'restock'
export type StockRouting = 'warehouse' | 'bar_direct'

export interface WarehouseStockRow {
  id: string
  periodMonth: string
  itemId: string
  itemCode: string
  itemName: string
  unitSymbol: string
  categoryName: string
  routing: StockRouting
  openingStock: number
  stockIn: number
  stockOut: number
  endingStock: number
  status: WarehouseStockStatus
  unitPrice: number | null
  totalValue: number | null
  expiryDate: string | null
  supplierName: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface WarehouseStockTotals {
  totalItems: number
  safeCount: number
  restockCount: number
  negativeCount: number
  totalStockValue: number
}

export interface WarehouseStockPageData {
  rows: WarehouseStockRow[]
  incomingByItem: Record<string, number>
  dailySoldByItem: Record<string, number>
  directToBarPurchases: MonthlyPurchaseReceiptSummary[]
  untrackedIncomingPurchases: MonthlyPurchaseReceiptSummary[]
}

/**
 * Input Barang Keluar otomatis per item dari Daily Report Sold (Fase 4).
 * Disediakan agar Fase 4 dapat langsung memperbarui Barang Keluar Gudang.
 */
export interface DailySoldOutEntry {
  itemId: string
  soldQty: number
}

/**
 * Menentukan apakah item masuk melalui Gudang atau langsung ke Bar.
 * Pengecualian bisnis: Buah segar dan Es Batu langsung ke Bar, tidak masuk Gudang.
 * Produk olahan (sirup, teh, bubuk, selai, saus, puree) tetap masuk Gudang kecuali
 * kategorinya sendiri adalah buah segar.
 */
export function classifyItemStockRouting(item: {
  name?: string | null
  categoryName?: string | null
}): StockRouting {
  const name = (item.name ?? '').trim()
  const categoryName = (item.categoryName ?? '').trim()
  const combined = `${categoryName} ${name}`.trim()
  if (!combined) return 'warehouse'

  if (ICE_PATTERNS.some((pattern) => pattern.test(combined))) {
    return 'bar_direct'
  }

  const categoryIsFreshFruit =
    FRUIT_PATTERNS.some((pattern) => pattern.test(categoryName)) &&
    !PROCESSED_FRUIT_EXCLUSION.test(categoryName)
  if (categoryIsFreshFruit) {
    return 'bar_direct'
  }

  if (
    FRUIT_PATTERNS.some((pattern) => pattern.test(name)) &&
    !PROCESSED_FRUIT_EXCLUSION.test(name) &&
    !PROCESSED_FRUIT_EXCLUSION.test(categoryName)
  ) {
    return 'bar_direct'
  }

  return 'warehouse'
}

export function isDirectToBarItem(item: {
  name?: string | null
  categoryName?: string | null
}): boolean {
  return classifyItemStockRouting(item) === 'bar_direct'
}

/** Menghitung Stok Akhir otomatis = Stok Awal + Barang Masuk - Barang Keluar. */
export function calculateEndingStock(
  openingStock: number,
  stockIn: number,
  stockOut: number,
): number {
  if (!Number.isFinite(openingStock) || !Number.isFinite(stockIn) || !Number.isFinite(stockOut)) {
    return 0
  }
  const value = Math.round((openingStock + stockIn - stockOut) * 1000) / 1000
  return Object.is(value, -0) ? 0 : value
}

/** Menentukan Status Stok otomatis: 'Perlu Restock' jika Stok Akhir <= 2, selain itu 'Aman'. */
export function deriveWarehouseStockStatus(endingStock: number): WarehouseStockStatus {
  return endingStock <= WAREHOUSE_RESTOCK_THRESHOLD ? 'restock' : 'aman'
}

/** Menghitung Total Nilai Stok otomatis = Stok Akhir x Harga per Unit (null bila harga kosong). */
export function calculateWarehouseStockValue(
  endingStock: number,
  unitPrice: number | null,
): number | null {
  if (unitPrice === null) return null
  if (!Number.isFinite(endingStock) || !Number.isFinite(unitPrice)) return null
  const value = Math.round(endingStock * unitPrice * 100) / 100
  return Object.is(value, -0) ? 0 : value
}

/**
 * Memisahkan Realisasi Pembelian bulanan menjadi Barang Masuk Gudang dan item
 * yang langsung ke Bar (Buah & Es Batu).
 */
export function filterWarehouseIncomingPurchases(
  summaries: MonthlyPurchaseReceiptSummary[],
): {
  warehouseIncoming: Map<string, number>
  warehousePurchases: MonthlyPurchaseReceiptSummary[]
  directToBarItems: MonthlyPurchaseReceiptSummary[]
} {
  const warehouseIncoming = new Map<string, number>()
  const warehousePurchases: MonthlyPurchaseReceiptSummary[] = []
  const directToBarItems: MonthlyPurchaseReceiptSummary[] = []

  for (const summary of summaries) {
    if (isDirectToBarItem({ name: summary.itemName, categoryName: summary.categoryName })) {
      directToBarItems.push(summary)
      continue
    }
    const qty = Number.isFinite(summary.totalActualQty)
      ? Math.round(summary.totalActualQty * 1000) / 1000
      : 0
    warehouseIncoming.set(summary.itemId, qty)
    warehousePurchases.push(summary)
  }

  return { warehouseIncoming, warehousePurchases, directToBarItems }
}

/** Menghitung ringkasan Total Nilai Stok dan jumlah status dari seluruh baris yang tampil. */
export function summarizeWarehouseStocks(
  rows: Pick<WarehouseStockRow, 'endingStock' | 'status' | 'totalValue'>[],
): WarehouseStockTotals {
  let safeCount = 0
  let restockCount = 0
  let negativeCount = 0
  let totalStockValue = 0

  for (const row of rows) {
    if (row.status === 'aman') {
      safeCount += 1
    } else {
      restockCount += 1
    }
    if (row.endingStock < 0) {
      negativeCount += 1
    }
    if (row.totalValue !== null && Number.isFinite(row.totalValue)) {
      totalStockValue += row.totalValue
    }
  }

  const roundedValue = Math.round(totalStockValue * 100) / 100
  return {
    totalItems: rows.length,
    safeCount,
    restockCount,
    negativeCount,
    totalStockValue: Object.is(roundedValue, -0) ? 0 : roundedValue,
  }
}

/**
 * Menerapkan data Barang Keluar dari Daily Report Sold (Fase 4) ke daftar baris gudang
 * dan menghitung ulang Stok Akhir, Status, dan Total Nilai Stok secara deterministik.
 */
export function applyDailySoldToWarehouseRows(
  rows: WarehouseStockRow[],
  soldByItem: ReadonlyMap<string, number>,
): WarehouseStockRow[] {
  return rows.map((row) => {
    const sold = soldByItem.get(row.itemId) ?? 0
    if (!Number.isFinite(sold) || sold < 0) {
      return row
    }
    const stockOut = Math.round(sold * 1000) / 1000
    const endingStock = calculateEndingStock(row.openingStock, row.stockIn, stockOut)
    return {
      ...row,
      stockOut,
      endingStock,
      status: deriveWarehouseStockStatus(endingStock),
      totalValue: calculateWarehouseStockValue(endingStock, row.unitPrice),
    }
  })
}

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

function requireNumber(value: unknown): number | null {
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return null
  return parsed
}

function optionalNumber(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return undefined
  return parsed
}

type JoinedOne<T> = T | T[] | null | undefined

function pickOne<T>(value: JoinedOne<T>): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

interface RawWarehouseStockRow {
  id: unknown
  period_month: unknown
  item_id: unknown
  opening_stock: unknown
  stock_out: unknown
  unit_price: unknown
  expiry_date: unknown
  supplier_name: unknown
  notes: unknown
  created_at: unknown
  updated_at: unknown
  items: JoinedOne<{
    code: unknown
    name: unknown
    units: JoinedOne<{ symbol: unknown; name: unknown }>
    categories: JoinedOne<{ name: unknown }>
  }>
}

function mapWarehouseStockRow(
  row: RawWarehouseStockRow,
  warehouseIncoming: ReadonlyMap<string, number>,
): WarehouseStockRow | null {
  const openingStock = requireNumber(row.opening_stock)
  const stockOut = requireNumber(row.stock_out)
  const unitPrice = optionalNumber(row.unit_price)

  if (openingStock === null || stockOut === null || unitPrice === undefined) {
    return null
  }

  const item = pickOne(row.items)
  const unit = pickOne(item?.units)
  const category = pickOne(item?.categories)

  const itemId = String(row.item_id)
  const itemName = item?.name ? String(item.name) : 'Item'
  const categoryName = category?.name ? String(category.name) : '-'
  const routing = classifyItemStockRouting({ name: itemName, categoryName })
  const stockIn = routing === 'bar_direct' ? 0 : (warehouseIncoming.get(itemId) ?? 0)
  const endingStock = calculateEndingStock(openingStock, stockIn, stockOut)

  return {
    id: String(row.id),
    periodMonth: periodDateToYearMonth(String(row.period_month)),
    itemId,
    itemCode: item?.code ? String(item.code) : '',
    itemName,
    unitSymbol: unit?.symbol ? String(unit.symbol) : unit?.name ? String(unit.name) : '-',
    categoryName,
    routing,
    openingStock,
    stockIn,
    stockOut,
    endingStock,
    status: deriveWarehouseStockStatus(endingStock),
    unitPrice,
    totalValue: calculateWarehouseStockValue(endingStock, unitPrice),
    expiryDate: row.expiry_date ? String(row.expiry_date) : null,
    supplierName: row.supplier_name ? String(row.supplier_name) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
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
    soldByItem.set(entry.itemId, Math.round(entry.soldQty * 1000) / 1000)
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

  const itemIdsToSync = new Set<string>(soldByItem.keys())
  for (const row of existingRows ?? []) {
    const itemId = String(row.item_id)
    const currentOut = requireNumber(row.stock_out) ?? 0
    if (!soldByItem.has(itemId) && currentOut !== 0) {
      itemIdsToSync.add(itemId)
    }
  }

  let updatedCount = 0
  for (const itemId of itemIdsToSync) {
    const stockOut = soldByItem.get(itemId) ?? 0
    const { data, error } = await supabase
      .from('warehouse_stocks')
      .update({ stock_out: stockOut, updated_by: user.id })
      .eq('period_month', range.startDate)
      .eq('item_id', itemId)
      .select('id')

    if (error) {
      return {
        success: false,
        error: formatWarehouseDbError(error, 'Gagal memperbarui Barang Keluar gudang.'),
        updatedCount,
      }
    }
    updatedCount += (data ?? []).length
  }

  return { success: true, error: null, updatedCount }
}
