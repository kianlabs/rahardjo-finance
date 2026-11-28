import { z } from 'zod'

import { readNumeric } from '../finance/money'
import type { MonthlyPurchaseReceiptSummary } from '../finance/monthlyPurchaseModel'
import { periodDateToYearMonth, YEAR_MONTH_REGEX } from '../finance/revenueModel'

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

export function roundWarehouseQty(value: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Math.round(value * 1000) / 1000
  return Object.is(rounded, -0) ? 0 : rounded
}

export function requireNumber(value: unknown): number | null {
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

export interface RawWarehouseStockRow {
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

export function mapWarehouseStockRow(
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
