import { z } from 'zod'

import { readNumeric } from './money'
import { periodDateToYearMonth, YEAR_MONTH_REGEX } from './revenueModel'

const MAX_AMOUNT = 999999999999.99
const MAX_QTY = 99999999999.999
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 99
  const text = value.toString().toLowerCase()
  if (text.includes('e')) return 99
  const fraction = text.split('.')[1]
  return fraction ? fraction.length : 0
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

function quantityFieldSchema(label: string) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => Number.isFinite(value), { message: `${label} harus berupa angka` })
    .refine((value) => value >= 0, { message: `${label} tidak boleh negatif` })
    .refine((value) => value <= MAX_QTY, { message: `${label} melebihi batas maksimal` })
    .refine((value) => decimalPlaces(value) <= 3, {
      message: `${label} maksimal 3 angka di belakang koma`,
    })
}

const optionalShortText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .optional()
    .or(z.literal(''))

export const monthlyPurchaseInputSchema = z.object({
  periodMonth: z.string().regex(YEAR_MONTH_REGEX, 'Periode bulan tidak valid (format YYYY-MM)'),
  itemId: z.string().uuid('Pilih item dari Master Data'),
  qtyProduct: optionalShortText(100, 'QTY Product'),
  plannedQty: quantityFieldSchema('Rencana Pembelian'),
  unitPrice: moneyFieldSchema('Harga Satuan').nullable(),
  cost: moneyFieldSchema('Cost'),
  actualQty: quantityFieldSchema('Realisasi Pembelian'),
  transactionDate: z
    .string()
    .trim()
    .refine((value) => value === '' || ISO_DATE_REGEX.test(value), {
      message: 'Tanggal transaksi tidak valid',
    })
    .optional()
    .or(z.literal('')),
  vendor: optionalShortText(120, 'Vendor'),
  paidBy: optionalShortText(120, 'Paid by'),
  notes: optionalShortText(500, 'Notes'),
})

export type MonthlyPurchaseInput = z.infer<typeof monthlyPurchaseInputSchema>

export interface MonthlyPurchaseItemOption {
  id: string
  code: string
  name: string
  unitSymbol: string
  unitName: string
  categoryName: string
  isActive: boolean
}

export interface MonthlyPurchaseRow {
  id: string
  periodMonth: string
  itemId: string
  itemCode: string
  itemName: string
  unitSymbol: string
  categoryName: string
  qtyProduct: string | null
  plannedQty: number
  unitPrice: number | null
  totalPrice: number | null
  budget: number | null
  cost: number
  actualQty: number
  transactionDate: string | null
  vendor: string | null
  paidBy: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface MonthlyPurchaseTotals {
  totalBudget: number
  totalCost: number
  variance: number
  itemCount: number
  totalActualQty: number
}

/**
 * Ringkasan Realisasi Pembelian per item per bulan untuk kebutuhan Fase 3
 * (Barang Masuk Gudang; pengecualian Buah & Es Batu ditangani di Fase 3).
 */
export interface MonthlyPurchaseReceiptSummary {
  itemId: string
  itemCode: string
  itemName: string
  unitSymbol: string
  categoryName: string
  periodMonth: string
  totalActualQty: number
  totalCost: number
  recordCount: number
}

/** Menghitung Harga Total = Harga Satuan x Rencana Pembelian (null jika Harga Satuan kosong). */
export function calculateTotalPrice(plannedQty: number, unitPrice: number | null): number | null {
  if (unitPrice === null) return null
  if (!Number.isFinite(plannedQty) || !Number.isFinite(unitPrice)) return null
  return Math.round(plannedQty * unitPrice * 100) / 100
}

/** Menghitung Budget otomatis = Harga Total (null jika Harga Satuan kosong). */
export function calculateBudget(plannedQty: number, unitPrice: number | null): number | null {
  return calculateTotalPrice(plannedQty, unitPrice)
}

/** Menghitung Total Budget dan Total Cost dari seluruh baris yang tampil pada bulan tersebut. */
export function summarizeMonthlyPurchases(
  rows: Pick<MonthlyPurchaseRow, 'budget' | 'cost' | 'actualQty'>[],
): MonthlyPurchaseTotals {
  let totalBudget = 0
  let totalCost = 0
  let totalActualQty = 0
  for (const row of rows) {
    if (row.budget !== null && Number.isFinite(row.budget)) {
      totalBudget += row.budget
    }
    if (Number.isFinite(row.cost)) {
      totalCost += row.cost
    }
    if (Number.isFinite(row.actualQty)) {
      totalActualQty += row.actualQty
    }
  }
  const roundedBudget = Math.round(totalBudget * 100) / 100
  const roundedCost = Math.round(totalCost * 100) / 100
  return {
    totalBudget: roundedBudget,
    totalCost: roundedCost,
    variance: Math.round((roundedCost - roundedBudget) * 100) / 100,
    itemCount: rows.length,
    totalActualQty: Math.round(totalActualQty * 1000) / 1000,
  }
}

/**
 * Mengagregasi Realisasi Pembelian per item dalam satu bulan.
 * Disediakan untuk integrasi Fase 3 (Barang Masuk Gudang / langsung Bar).
 */
export function aggregateRealizedByItem(
  rows: MonthlyPurchaseRow[],
  periodMonth: string,
): MonthlyPurchaseReceiptSummary[] {
  const byItem = new Map<string, MonthlyPurchaseReceiptSummary>()
  for (const row of rows) {
    const existing = byItem.get(row.itemId)
    if (existing) {
      existing.totalActualQty = Math.round((existing.totalActualQty + row.actualQty) * 1000) / 1000
      existing.totalCost = Math.round((existing.totalCost + row.cost) * 100) / 100
      existing.recordCount += 1
    } else {
      byItem.set(row.itemId, {
        itemId: row.itemId,
        itemCode: row.itemCode,
        itemName: row.itemName,
        unitSymbol: row.unitSymbol,
        categoryName: row.categoryName,
        periodMonth,
        totalActualQty: Math.round(row.actualQty * 1000) / 1000,
        totalCost: Math.round(row.cost * 100) / 100,
        recordCount: 1,
      })
    }
  }
  return Array.from(byItem.values()).sort((a, b) => a.itemName.localeCompare(b.itemName, 'id'))
}

/** Mengubah input angka opsional (kosong -> null, tidak valid -> NaN). */
export function parseOptionalNumberInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const normalized = trimmed.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

/** Mengubah input angka (kosong -> 0, tidak valid -> NaN). */
export function parseNumericOrZeroInput(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed === '') return 0
  const normalized = trimmed.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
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

export type JoinedOne<T> = T | T[] | null | undefined

export function pickOne<T>(value: JoinedOne<T>): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

export interface RawItemOption {
  id: unknown
  code: unknown
  name: unknown
  is_active: unknown
  units: JoinedOne<{ name: unknown; symbol: unknown }>
  categories: JoinedOne<{ name: unknown }>
}

export interface RawMonthlyPurchaseRow {
  id: unknown
  period_month: unknown
  item_id: unknown
  qty_product: unknown
  planned_qty: unknown
  unit_price: unknown
  total_price: unknown
  budget: unknown
  cost: unknown
  actual_qty: unknown
  transaction_date: unknown
  vendor: unknown
  paid_by: unknown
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

export function mapMonthlyPurchaseItemOption(raw: RawItemOption): MonthlyPurchaseItemOption {
  const unit = pickOne(raw.units)
  const category = pickOne(raw.categories)
  return {
    id: String(raw.id),
    code: String(raw.code ?? ''),
    name: String(raw.name ?? ''),
    unitSymbol: unit?.symbol ? String(unit.symbol) : unit?.name ? String(unit.name) : '-',
    unitName: unit?.name ? String(unit.name) : '-',
    categoryName: category?.name ? String(category.name) : '-',
    isActive: Boolean(raw.is_active),
  }
}

export function mapMonthlyPurchaseRow(row: RawMonthlyPurchaseRow): MonthlyPurchaseRow | null {
  const plannedQty = requireNumber(row.planned_qty)
  const unitPrice = optionalNumber(row.unit_price)
  const totalPrice = optionalNumber(row.total_price)
  const budget = optionalNumber(row.budget)
  const cost = requireNumber(row.cost)
  const actualQty = requireNumber(row.actual_qty)

  if (
    plannedQty === null ||
    unitPrice === undefined ||
    totalPrice === undefined ||
    budget === undefined ||
    cost === null ||
    actualQty === null
  ) {
    return null
  }

  const item = pickOne(row.items)
  const unit = pickOne(item?.units)
  const category = pickOne(item?.categories)

  return {
    id: String(row.id),
    periodMonth: periodDateToYearMonth(String(row.period_month)),
    itemId: String(row.item_id),
    itemCode: item?.code ? String(item.code) : '',
    itemName: item?.name ? String(item.name) : 'Item',
    unitSymbol: unit?.symbol ? String(unit.symbol) : unit?.name ? String(unit.name) : '-',
    categoryName: category?.name ? String(category.name) : '-',
    qtyProduct: row.qty_product ? String(row.qty_product) : null,
    plannedQty,
    unitPrice,
    totalPrice,
    budget,
    cost,
    actualQty,
    transactionDate: row.transaction_date ? String(row.transaction_date) : null,
    vendor: row.vendor ? String(row.vendor) : null,
    paidBy: row.paid_by ? String(row.paid_by) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}
