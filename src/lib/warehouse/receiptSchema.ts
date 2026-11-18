import { z } from 'zod'

const quantitySchema = z
  .number({ message: 'Jumlah penerimaan harus berupa angka' })
  .positive('Jumlah penerimaan harus lebih besar dari 0')
  .refine(
    (val) => {
      const parts = val.toString().split('.')
      return !parts[1] || parts[1].length <= 3
    },
    { message: 'Maksimal 3 angka di belakang koma' }
  )

export const receiptLineInputSchema = z.object({
  itemId: z.string().min(1, 'Pilih item terlebih dahulu'),
  unitId: z.string().min(1, 'Pilih satuan terlebih dahulu'),
  quantity: quantitySchema,
})

export const receiptInputSchema = z.object({
  vendorId: z.string().min(1, 'Pilih vendor terlebih dahulu'),
  receivedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal penerimaan tidak valid'),
  invoiceNumber: z
    .string()
    .max(100, 'Nomor faktur maksimal 100 karakter')
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .max(200, 'Catatan maksimal 200 karakter')
    .optional()
    .or(z.literal('')),
  lines: z
    .array(receiptLineInputSchema)
    .min(1, 'Penerimaan barang harus memiliki minimal satu rincian item'),
})

export type ReceiptLineInput = z.infer<typeof receiptLineInputSchema>
export type ReceiptInput = z.infer<typeof receiptInputSchema>

export function validateReceiptInput(input: unknown) {
  return receiptInputSchema.safeParse(input)
}

export interface ReceiptUnitConversion {
  fromUnitId: string
  multiplier: number
}

export function resolveConversionFactor(
  baseUnitId: string | null,
  receivedUnitId: string,
  conversions: ReceiptUnitConversion[]
): { conversionFactor: number } | { error: string } {
  if (!baseUnitId) {
    return { error: 'Item tidak ditemukan.' }
  }

  if (receivedUnitId === baseUnitId) {
    return { conversionFactor: 1 }
  }

  const match = conversions.find((conversion) => conversion.fromUnitId === receivedUnitId)
  if (!match) {
    return {
      error: 'Konversi satuan dari unit yang dipilih ke satuan dasar item tidak ditemukan di master data.',
    }
  }

  if (!(match.multiplier > 0)) {
    return { error: 'Konversi satuan tidak valid.' }
  }

  return { conversionFactor: match.multiplier }
}
