import { z } from 'zod'

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid')

function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 99
  const text = value.toString().toLowerCase()
  if (text.includes('e')) return 99
  const fraction = text.split('.')[1]
  return fraction ? fraction.length : 0
}

function moneySchema(label: string, allowZero: boolean) {
  return z
    .number({ message: `${label} harus berupa angka` })
    .refine((value) => (allowZero ? value >= 0 : value > 0), {
      message: allowZero ? `${label} tidak boleh negatif` : `${label} harus lebih besar dari 0`,
    })
    .refine((value) => decimalPlaces(value) <= 2, {
      message: `${label} maksimal 2 angka di belakang koma`,
    })
}

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .optional()
    .or(z.literal(''))

export const DEFAULT_INDIRECT_EXPENSE_CATEGORIES = [
  'Listrik/Air',
  'Wifi',
  'Iuran',
  'Gaji',
  'Sewa',
] as const

const AUTO_COMPUTED_CATEGORY = /insentif|pajak/i
export const AUTO_COMPUTED_CATEGORY_MESSAGE =
  'Insentif diatur manual di halaman Laba Rugi dan Pajak disinkronkan dari Rekapan Keuangan; jangan dibuat sebagai kategori pengeluaran terpisah.'
export const expenseCategoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama kategori wajib diisi')
    .max(80, 'Nama kategori maksimal 80 karakter')
    .refine((value) => !AUTO_COMPUTED_CATEGORY.test(value), { message: AUTO_COMPUTED_CATEGORY_MESSAGE }),
})

export const expenseInputSchema = z.object({
  categoryId: z.string().uuid('Pilih kategori pengeluaran'),
  expenseDate: dateSchema,
  amount: moneySchema('Jumlah pengeluaran', false),
  paymentReference: optionalText(100, 'Referensi pembayaran'),
  notes: optionalText(500, 'Catatan'),
})

export const budgetLineInputSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Bulan anggaran tidak valid'),
  categoryId: z.string().uuid('Pilih kategori anggaran'),
  plannedAmount: moneySchema('Jumlah rencana', true),
})

export const monthlyIncentiveInputSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Bulan insentif tidak valid'),
  amount: moneySchema('Nominal insentif', true),
})

export const monthlyAdjustmentsInputSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Bulan laporan tidak valid'),
  incentive: moneySchema('Nominal insentif', true),
  taxAmount: moneySchema('Nominal pajak / PPh', true).nullable(),
})

export const purchaseLineInputSchema = z.object({
  itemId: z.string().uuid('Pilih item'),
  quantity: z
    .number({ message: 'Jumlah harus berupa angka' })
    .positive('Jumlah harus lebih besar dari 0')
    .refine((value) => decimalPlaces(value) <= 3, 'Jumlah maksimal 3 angka di belakang koma'),
  unitPrice: moneySchema('Harga satuan', true),
})

export const purchaseInputSchema = z.object({
  vendorId: z.string().uuid('Pilih vendor'),
  purchasedOn: dateSchema,
  notes: optionalText(500, 'Catatan'),
  lines: z.array(purchaseLineInputSchema).min(1, 'Pembelian harus memiliki minimal satu baris'),
})

export const purchaseStatusSchema = z.enum(['DRAFT', 'ORDERED', 'CLOSED'])

export const paymentInputSchema = z.object({
  purchaseId: z.string().uuid('Pembelian tidak valid'),
  paidOn: dateSchema,
  amount: moneySchema('Jumlah pembayaran', false),
  reference: optionalText(100, 'Referensi'),
})

export const ratePercentSchema = z
  .number({ message: 'Tarif harus berupa angka' })
  .min(0, 'Tarif tidak boleh negatif')
  .max(100, 'Tarif maksimal 100%')
  .refine((value) => decimalPlaces(value) <= 2, 'Tarif maksimal 2 angka di belakang koma')

export const settingKeySchema = z.enum(['incentive_rate', 'tax_rate'])

export type ExpenseCategoryInput = z.infer<typeof expenseCategoryInputSchema>
export type ExpenseInput = z.infer<typeof expenseInputSchema>
export type BudgetLineInput = z.infer<typeof budgetLineInputSchema>
export type PurchaseInput = z.infer<typeof purchaseInputSchema>
export type PaymentInput = z.infer<typeof paymentInputSchema>

export function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

export function percentToRate(percent: number): number {
  return percent / 100
}

export function rateToPercent(rate: number): number {
  return rate * 100
}
