export { formatDate, todayIsoDate } from './receiptFormat'

export const STOCKTAKE_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draf',
  POSTED: 'Diposting',
}

export function formatQty(value: string): string {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return value
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(parsed)
}
