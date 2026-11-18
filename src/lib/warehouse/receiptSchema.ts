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

export const MAX_UNIT_PRICE = 1_000_000_000
export const PRICE_REQUIRED_MESSAGE = 'Harga satuan wajib diisi. Isi 0 hanya jika barang gratis.'
const PRICE_INVALID_MESSAGE = 'Harga satuan harus berupa angka'

export type PriceParseResult = { ok: true; value: number | undefined } | { ok: false; message: string }

const THOUSANDS_PATTERN = /^\d{1,3}(\.\d{3})+$/

function toPriceResult(text: string): PriceParseResult {
  const [integerPart, decimalPart, ...rest] = text.split(',')
  if (rest.length > 0) return { ok: false, message: PRICE_INVALID_MESSAGE }
  const hasComma = decimalPart !== undefined
  const integerOk = /^\d+$/.test(integerPart) || THOUSANDS_PATTERN.test(integerPart)
  if (hasComma && (!integerOk || !/^\d+$/.test(decimalPart))) return { ok: false, message: PRICE_INVALID_MESSAGE }
  let normalized = hasComma ? integerPart.replace(/\./g, '') + '.' + decimalPart : integerPart
  if (!hasComma && THOUSANDS_PATTERN.test(integerPart)) normalized = integerPart.replace(/\./g, '')
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { ok: false, message: PRICE_INVALID_MESSAGE }
  if ((normalized.split('.')[1]?.length ?? 0) > 2) return { ok: false, message: 'Maksimal 2 angka desimal.' }
  const value = Number(normalized)
  if (value > MAX_UNIT_PRICE) return { ok: false, message: 'Harga terlalu besar.' }
  return { ok: true, value }
}

/**
 * Parses a price typed by a user. Accepts plain numbers, "1500.5", "1.500,5" (id-ID),
 * "1.500" (thousands grouping) and "1,5" (decimal comma). Blank gives value undefined.
 */
export function parsePrice(value: unknown): PriceParseResult {
  if (value === undefined || value === null) return { ok: true, value: undefined }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { ok: false, message: PRICE_INVALID_MESSAGE }
    if (value < 0) return { ok: false, message: 'Harga satuan tidak boleh negatif' }
    if (value > MAX_UNIT_PRICE) return { ok: false, message: 'Harga terlalu besar.' }
    return { ok: true, value }
  }
  if (typeof value !== 'string') return { ok: false, message: PRICE_INVALID_MESSAGE }
  const text = value.trim().replace(/\s/g, '')
  if (text === '') return { ok: true, value: undefined }
  return toPriceResult(text)
}

/** Same parsing as parsePrice; NaN for invalid input, undefined for blank. */
export function parsePriceInput(value: unknown): number | undefined {
  const result = parsePrice(value)
  return result.ok ? result.value : Number.NaN
}

function makeUnitPriceSchema(requirePrice: boolean) {
  const transform = z.unknown().transform((raw, ctx): number | undefined => {
    const result = parsePrice(raw)
    if (!result.ok) {
      ctx.addIssue({ code: 'custom', message: result.message })
      return z.NEVER
    }
    if (result.value === undefined && requirePrice) {
      ctx.addIssue({ code: 'custom', message: PRICE_REQUIRED_MESSAGE })
      return z.NEVER
    }
    return result.value
  })
  return z.unknown().optional().pipe(transform)
}

function makeReceiptLineSchema(requirePrice: boolean) {
  return z.object({
    itemId: z.string().min(1, 'Pilih item terlebih dahulu'),
    unitId: z.string().min(1, 'Pilih satuan terlebih dahulu'),
    quantity: quantitySchema,
    unitPrice: makeUnitPriceSchema(requirePrice),
  })
}

export const receiptLineInputSchema = makeReceiptLineSchema(false)

function makeReceiptSchema(requirePrice: boolean) {
  const lineSchema = makeReceiptLineSchema(requirePrice)
  return z.object({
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
      .array(lineSchema)
      .min(1, 'Penerimaan barang harus memiliki minimal satu rincian item'),
  })
}

export const receiptInputSchema = makeReceiptSchema(false)
const receiptInputSchemaWithPrice = makeReceiptSchema(true)

export type ReceiptLineInput = z.infer<typeof receiptLineInputSchema>
export type ReceiptInput = z.infer<typeof receiptInputSchema>

export interface ReceiptValidationOptions {
  /** ADMIN only: every line must carry an explicit unit price (0 allowed when typed). */
  requirePrice?: boolean
}

export function validateReceiptInput(input: unknown, options: ReceiptValidationOptions = {}) {
  const schema = options.requirePrice ? receiptInputSchemaWithPrice : receiptInputSchema
  return schema.safeParse(input)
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
