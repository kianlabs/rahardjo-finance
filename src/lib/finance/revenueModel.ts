import { z } from 'zod'

import { currentJakartaYearMonth } from '../date/jakarta'
import { readNumeric } from './money'

export { currentJakartaYearMonth }

const MAX_AMOUNT = 999999999999.99

function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 99
  const text = value.toString().toLowerCase()
  if (text.includes('e')) return 99
  const fraction = text.split('.')[1]
  return fraction ? fraction.length : 0
}

function revenueAmountSchema(label: string) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => Number.isFinite(value), { message: `${label} harus berupa angka` })
    .refine((value) => value >= 0, { message: `${label} tidak boleh negatif` })
    .refine((value) => value <= MAX_AMOUNT, { message: `${label} melebihi batas maksimal` })
    .refine((value) => decimalPlaces(value) <= 2, {
      message: `${label} maksimal 2 angka di belakang koma`,
    })
}

export const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

export const monthlyRevenueInputSchema = z.object({
  periodMonth: z.string().regex(YEAR_MONTH_REGEX, 'Periode bulan tidak valid (format YYYY-MM)'),
  omzetMoka: revenueAmountSchema('Omzet Moka'),
  tax: revenueAmountSchema('Tax'),
  gofood: revenueAmountSchema('GoFood'),
  shopeeFood: revenueAmountSchema('Shopee Food'),
  notes: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional()
    .or(z.literal('')),
})

export type MonthlyRevenueInput = z.infer<typeof monthlyRevenueInputSchema>

export interface RevenueComponents {
  omzetMoka: number
  tax: number
  gofood: number
  shopeeFood: number
}

export interface MonthlyRevenueRow extends RevenueComponents {
  id: string
  periodMonth: string
  nettIncome: number
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** Menghitung Nett Income = Omzet Moka - Tax + GoFood + Shopee Food (presisi 2 desimal). */
export function calculateNettIncome(components: RevenueComponents): number {
  const sum = components.omzetMoka - components.tax + components.gofood + components.shopeeFood
  if (!Number.isFinite(sum)) return 0
  return Math.round(sum * 100) / 100
}

/** Konversi nilai DATE DB ("2025-10-01") ke "2025-10". */
export function periodDateToYearMonth(periodDate: string): string {
  return periodDate.slice(0, 7)
}

/** Mengubah input teks angka (kosong dianggap 0) menjadi number, atau NaN bila tidak valid. */
export function parseRevenueFieldInput(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed === '') return 0
  const normalized = trimmed.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

/** Memeriksa apakah periode bulan sudah dipakai oleh record lain. */
export function hasDuplicatePeriodMonth(
  rows: Pick<MonthlyRevenueRow, 'id' | 'periodMonth'>[],
  periodMonth: string,
  excludeId?: string | null,
): boolean {
  return rows.some((row) => row.periodMonth === periodMonth && row.id !== excludeId)
}

function requireNumber(value: unknown): number | null {
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return null
  return parsed
}

export interface RawMonthlyRevenueRow {
  id: unknown
  period_month: unknown
  omzet_moka: unknown
  tax: unknown
  gofood: unknown
  shopee_food: unknown
  nett_income: unknown
  notes: unknown
  created_at: unknown
  updated_at: unknown
}

export function mapMonthlyRevenueRow(row: RawMonthlyRevenueRow): MonthlyRevenueRow | null {
  const omzetMoka = requireNumber(row.omzet_moka)
  const tax = requireNumber(row.tax)
  const gofood = requireNumber(row.gofood)
  const shopeeFood = requireNumber(row.shopee_food)
  const nettIncome = requireNumber(row.nett_income)

  if (
    omzetMoka === null ||
    tax === null ||
    gofood === null ||
    shopeeFood === null ||
    nettIncome === null
  ) {
    return null
  }

  return {
    id: String(row.id),
    periodMonth: periodDateToYearMonth(String(row.period_month)),
    omzetMoka,
    tax,
    gofood,
    shopeeFood,
    nettIncome,
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}
