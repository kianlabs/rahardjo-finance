import { z } from 'zod'

const countedQtySchema = z
  .number({ message: 'Hasil hitung harus berupa angka' })
  .min(0, 'Hasil hitung tidak boleh negatif')
  .refine(
    (val) => {
      const parts = val.toString().split('.')
      return !parts[1] || parts[1].length <= 3
    },
    { message: 'Maksimal 3 angka di belakang koma' }
  )

const systemQtySchema = z
  .string()
  .regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/, 'Stok sistem tidak valid')
  .refine((val) => Number(val) >= 0, { message: 'Stok sistem tidak boleh negatif' })

export const stocktakeLineInputSchema = z.object({
  itemId: z.string().min(1, 'Pilih item terlebih dahulu'),
  systemQty: systemQtySchema,
  countedQty: countedQtySchema,
})

export const stocktakeInputSchema = z
  .object({
    locationId: z.string().min(1, 'Pilih lokasi terlebih dahulu'),
    countedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal hitung tidak valid'),
    reason: z.string().trim().min(1, 'Alasan stok opname wajib diisi').max(500, 'Alasan maksimal 500 karakter'),
    lines: z.array(stocktakeLineInputSchema).min(1, 'Stok opname harus memiliki minimal satu baris hitungan'),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>()
    value.lines.forEach((line, index) => {
      if (seen.has(line.itemId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Item tidak boleh dihitung dua kali dalam satu stok opname',
          path: ['lines', index, 'itemId'],
        })
      }
      seen.add(line.itemId)
    })
  })

export type StocktakeLineInput = z.infer<typeof stocktakeLineInputSchema>
export type StocktakeInput = z.infer<typeof stocktakeInputSchema>

export function validateStocktakeInput(input: unknown) {
  return stocktakeInputSchema.safeParse(input)
}
