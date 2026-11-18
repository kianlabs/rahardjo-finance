import type { NamedOption } from '@/lib/finance/api'
import { lineAmount } from '@/lib/finance/calc'

export interface LineDraft {
  itemId: string
  quantity: string
  unitPrice: string
}

export function blankLine(items: NamedOption[]): LineDraft {
  return { itemId: items[0]?.id ?? '', quantity: '', unitPrice: '' }
}

/** Live line total, or null while quantity/price are not valid yet. */
export function linePreview(line: LineDraft): number | null {
  return Number(line.quantity) > 0 && Number(line.unitPrice) >= 0
    ? lineAmount(Number(line.quantity), Number(line.unitPrice))
    : null
}
