import { AlertTriangle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { PnlView } from '@/lib/finance/calc'
import type { PageId } from '@/types/navigation'

interface HppStatusAlertProps {
  pnl: PnlView
  onNavigate?: (page: PageId) => void
}

/** Explains why HPP aktual (and every number derived from it) is not shown yet. */
export function HppStatusAlert({ pnl, onNavigate }: HppStatusAlertProps) {
  if (pnl.hppStatus === 'ready') return null
  const isMissingCost = pnl.hppStatus === 'missing_cost'
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-warning-border bg-warning-soft p-4 text-warning-foreground sm:flex-row sm:items-start"
    >
      <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
      <div className="grid flex-1 gap-1 text-sm">
        <p className="font-medium">HPP aktual belum bisa dihitung</p>
        <p className="opacity-90">
          {isMissingCost
            ? `Ada ${pnl.missingItemIds.length} bahan terpakai tanpa biaya perolehan dari Penerimaan Barang berstatus POSTED maupun Belanja Bulanan. Laba kotor dan laba bersih disembunyikan sampai biaya perolehan tercatat.`
            : 'Belum ada konsumsi bahan tercatat bulan ini. Laba kotor dan laba bersih belum bisa dihitung.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 self-start">
        {isMissingCost ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate?.('monthlyPurchase')}
            >
              Lengkapi di Belanja Bulanan →
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate?.('warehouse')}
            >
              Buka Stok Gudang →
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate?.('shift')}
          >
            Buka laporan shift
          </Button>
        )}
      </div>
    </div>
  )
}
