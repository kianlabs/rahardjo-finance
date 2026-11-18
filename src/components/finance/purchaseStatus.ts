import type { PurchaseRow } from '@/lib/finance/api'

export type PurchaseStatus = PurchaseRow['status']

export const PURCHASE_STATUS: Record<PurchaseStatus, { label: string; variant: 'secondary' | 'info' | 'good' }> = {
  DRAFT: { label: 'Draf', variant: 'secondary' },
  ORDERED: { label: 'Dipesan', variant: 'info' },
  CLOSED: { label: 'Ditutup', variant: 'good' },
}
