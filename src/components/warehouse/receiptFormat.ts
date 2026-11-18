import type { ReceiptFormOptions, ReceiptUnitOption } from '@/lib/data/receipts'

export interface ReceiptLineDraft {
  itemId: string
  unitId: string
  quantity: string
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
  }
}
