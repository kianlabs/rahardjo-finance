import { parsePriceInput } from '@/lib/warehouse/receiptSchema'
import type { ReceiptFormOptions, ReceiptUnitOption } from '@/lib/data/receipts'

export interface ReceiptLineDraft {
  itemId: string
  unitId: string
  quantity: string
  unitPrice: string
}

export function todayIsoDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

export function unitsForItem(options: ReceiptFormOptions, itemId: string): ReceiptUnitOption[] {
  const item = options.items.find((candidate) => candidate.id === itemId)
  if (!item) return []
  const extra = new Set(
    options.conversions.filter((conversion) => conversion.itemId === itemId).map((conversion) => conversion.fromUnitId)
  )
  return options.units.filter((unit) => unit.id === item.baseUnitId || extra.has(unit.id))
}

export function blankLine(options: ReceiptFormOptions): ReceiptLineDraft {
  const item = options.items[0]
  return {
    itemId: item?.id ?? '',
    unitId: item?.baseUnitId ?? '',
    quantity: '',
    unitPrice: '',
  }
}

/** Qty × price for one draft line; null when quantity or price is blank or invalid. */
export function lineSubtotal(line: ReceiptLineDraft): number | null {
  const quantity = Number(line.quantity)
  const price = parsePriceInput(line.unitPrice)
  if (line.quantity.trim() === '' || !Number.isFinite(quantity)) return null
  if (price === undefined || !Number.isFinite(price)) return null
  return quantity * price
}

/** Sum of valid line subtotals; null when no line has a valid subtotal. */
export function receiptTotal(lines: ReceiptLineDraft[]): number | null {
  const subtotals = lines.map(lineSubtotal).filter((value): value is number => value !== null)
  if (subtotals.length === 0) return null
  return subtotals.reduce((sum, value) => sum + value, 0)
}

/** Maps zod issues on `lines.N.unitPrice` to a message per line index. */
export function priceErrorsByLine(issues: { path: PropertyKey[]; message: string }[]): Record<number, string> {
  const errors: Record<number, string> = {}
  for (const issue of issues) {
    const [root, index, field] = issue.path
    if (root === 'lines' && typeof index === 'number' && field === 'unitPrice' && !(index in errors)) {
      errors[index] = issue.message
    }
  }
  return errors
}
