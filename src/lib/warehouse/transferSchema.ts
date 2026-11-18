import { z } from 'zod'

export const transferInputSchema = z.object({
  itemId: z.string().min(1, 'Pilih item terlebih dahulu'),
  quantity: z
    .number({ message: 'Jumlah transfer harus berupa angka' })
    .positive('Jumlah transfer harus lebih besar dari 0')
    .refine(
      (val) => {
        const parts = val.toString().split('.')
        return !parts[1] || parts[1].length <= 3
      },
      { message: 'Maksimal 3 angka di belakang koma' }
    ),
  notes: z
    .string()
    .max(200, 'Catatan maksimal 200 karakter')
    .optional()
    .or(z.literal('')),
})

export type TransferInput = z.infer<typeof transferInputSchema>

export function validateTransferInput(input: unknown) {
  return transferInputSchema.safeParse(input)
}
