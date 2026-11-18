import { z } from 'zod'

const nameSchema = z.string().trim().min(1, 'Nama wajib diisi').max(80, 'Nama maksimal 80 karakter')

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .optional()
    .or(z.literal(''))

const nonNegative = (label: string) =>
  z.number({ message: `${label} harus berupa angka` }).min(0, `${label} tidak boleh negatif`)

export const categoryInputSchema = z.object({
  name: nameSchema,
  description: optionalText(200, 'Keterangan'),
})

export const unitInputSchema = z.object({
  name: nameSchema,
  symbol: z
    .string()
    .trim()
    .min(1, 'Simbol wajib diisi')
    .max(12, 'Simbol maksimal 12 karakter'),
})

export const vendorInputSchema = z.object({
  name: nameSchema,
  contactPerson: optionalText(80, 'Nama kontak'),
  phone: optionalText(30, 'Telepon'),
  address: optionalText(200, 'Alamat'),
})

export const itemInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode item wajib diisi')
    .max(32, 'Kode item maksimal 32 karakter')
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'Kode item hanya huruf, angka, garis bawah, atau tanda hubung'),
  name: nameSchema,
  categoryId: z.string().min(1, 'Pilih kategori terlebih dahulu'),
  baseUnitId: z.string().min(1, 'Pilih satuan dasar terlebih dahulu'),
  minStockAlert: nonNegative('Stok minimum'),
  defaultUnitCost: nonNegative('Harga acuan'),
  monthlyUsageLimit: nonNegative('Batas pemakaian').nullable(),
})

export const conversionInputSchema = z
  .object({
    itemId: z.string().min(1, 'Pilih item terlebih dahulu'),
    fromUnitId: z.string().min(1, 'Pilih satuan pembelian terlebih dahulu'),
    baseUnitId: z.string().min(1, 'Item belum punya satuan dasar'),
    multiplier: z.number({ message: 'Pengali harus berupa angka' }).positive('Pengali harus lebih besar dari 0'),
  })
  .refine((value) => value.fromUnitId !== value.baseUnitId, {
    message: 'Satuan pembelian harus berbeda dari satuan dasar',
    path: ['fromUnitId'],
  })

// Input item versi barista: tanpa harga acuan + batas pemakaian (keduanya
// Finance/ADMIN-only, doc 03). Dipakai create/update item oleh barista; kolom
// keuangan dijaga juga oleh trigger DB trg_item_barista_restricted_columns.
export const itemBasicInputSchema = itemInputSchema.omit({
  defaultUnitCost: true,
  monthlyUsageLimit: true,
})

export type CategoryInput = z.infer<typeof categoryInputSchema>
export type UnitInput = z.infer<typeof unitInputSchema>
export type VendorInput = z.infer<typeof vendorInputSchema>
export type ItemInput = z.infer<typeof itemInputSchema>
export type ItemBasicInput = z.infer<typeof itemBasicInputSchema>
export type ConversionInput = z.infer<typeof conversionInputSchema>
