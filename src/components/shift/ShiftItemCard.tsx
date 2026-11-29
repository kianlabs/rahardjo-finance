import { useId, useState } from 'react'
import { AlertCircle, ChevronDown, ChevronUp, Lock } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { roundQty, type ShiftLineInput } from '@/lib/shift/calc'
import { cn } from '@/lib/utils'
import { ClosingValue } from './ClosingValue'
import { NegativeClosingWarning } from './NegativeClosingWarning'
import { QtyInput } from './QtyInput'
import { ShiftFormula } from './ShiftFormula'
import { isWasteReasonMissing, type ShiftLineChangeHandler } from './shiftLineFields'
import { WasteReasonField } from './WasteReasonField'

interface ShiftItemCardProps {
  line: ShiftLineInput
  isReadOnly: boolean
  canEditOpening?: boolean
  openingHint?: string
  error?: string
  onChange: ShiftLineChangeHandler
}

export function ShiftItemCard({
  line,
  isReadOnly,
  canEditOpening = false,
  openingHint = 'Terkunci setelah awal bulan',
  error,
  onChange,
}: ShiftItemCardProps) {
  const idPrefix = useId()
  const hasExtras = line.calibration_qty > 0 || line.waste_qty > 0
  const [extrasExpanded, setExtrasExpanded] = useState(hasExtras)
  const showExtras = extrasExpanded || hasExtras
  const isNegative = line.closing_qty < 0
  const wasteMissing = isWasteReasonMissing(line)
  const showOpeningInput = canEditOpening && !isReadOnly
  const incomingTotal = roundQty((line.incoming_1_qty || 0) + (line.incoming_2_qty || 0))
  const hasAnyInput = incomingTotal > 0 || line.sold_qty > 0 || hasExtras
  const unit = line.unit_symbol || undefined

  return (
    <article
      className={cn(
        'grid gap-3 rounded-xl border bg-card p-3.5 shadow-xs transition-colors',
        hasAnyInput && !error && !isNegative && 'border-primary/30',
        (error || isNegative) && 'border-danger-border',
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="truncate text-base font-semibold leading-snug">{line.item_name || line.item_code}</h4>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-mono">{line.item_code}</span>
            <span>·</span>
            <span>{line.unit_symbol || '-'}</span>
            {!showOpeningInput && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5" data-testid="opening-qty">
                  <Lock className="size-3" aria-hidden="true" />
                  Awal {line.opening_qty}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="grid shrink-0 justify-items-end gap-0.5">
          <span className="text-[11px] text-muted-foreground">Akhir</span>
          <ClosingValue value={line.closing_qty} unit={line.unit_symbol} />
        </div>
      </header>

      {error && (
        <p className="flex items-start gap-2 text-sm text-danger-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {showOpeningInput && (
        <div className="grid gap-1.5 rounded-lg border bg-muted/30 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`${idPrefix}-opening_qty`} className="text-xs font-medium">
              Stok awal
            </Label>
            <span className="text-[11px] text-muted-foreground">{openingHint}</span>
          </div>
          <QtyInput
            id={`${idPrefix}-opening_qty`}
            value={line.opening_qty}
            unit={unit}
            disabled={isReadOnly}
            onValueChange={(v) => onChange(line.item_id, 'opening_qty', v)}
          />
        </div>
      )}

      {/* 2 kolom utama paling sering diisi barista: Masuk & Terjual */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="grid min-w-0 gap-1">
          <Label htmlFor={`${idPrefix}-incoming_1_qty`} className="text-xs font-medium text-muted-foreground">
            Masuk
          </Label>
          <QtyInput
            id={`${idPrefix}-incoming_1_qty`}
            value={incomingTotal}
            unit={unit}
            disabled={isReadOnly}
            onValueChange={(v) => onChange(line.item_id, 'incoming_1_qty', v)}
          />
        </div>
        <div className="grid min-w-0 gap-1">
          <Label htmlFor={`${idPrefix}-sold_qty`} className="text-xs font-medium text-muted-foreground">
            Terjual
          </Label>
          <QtyInput
            id={`${idPrefix}-sold_qty`}
            value={line.sold_qty}
            unit={unit}
            disabled={isReadOnly}
            onValueChange={(v) => onChange(line.item_id, 'sold_qty', v)}
          />
        </div>
      </div>

      {/* Kalibrasi & Rusak opsional — ringkas 1-tap agar tidak memenuhi layar HP */}
      {!showExtras ? (
        !isReadOnly && (
          <button
            type="button"
            onClick={() => setExtrasExpanded(true)}
            className="flex items-center justify-between rounded-md px-1 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          >
            <span>+ Kalibrasi / Rusak (opsional)</span>
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </button>
        )
      ) : (
        <div className="grid gap-2.5 border-t pt-2.5">
          {!hasExtras && !isReadOnly && (
            <button
              type="button"
              onClick={() => setExtrasExpanded(false)}
              className="flex items-center justify-between rounded-md px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <span>Kalibrasi &amp; Rusak</span>
              <ChevronUp className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="grid min-w-0 gap-1">
              <Label htmlFor={`${idPrefix}-calibration_qty`} className="text-xs font-medium text-muted-foreground">
                Kalibrasi
              </Label>
              <QtyInput
                id={`${idPrefix}-calibration_qty`}
                value={line.calibration_qty}
                unit={unit}
                disabled={isReadOnly}
                onValueChange={(v) => onChange(line.item_id, 'calibration_qty', v)}
              />
            </div>
            <div className="grid min-w-0 gap-1">
              <Label htmlFor={`${idPrefix}-waste_qty`} className="text-xs font-medium text-muted-foreground">
                Rusak/Exp
              </Label>
              <QtyInput
                id={`${idPrefix}-waste_qty`}
                value={line.waste_qty}
                unit={unit}
                disabled={isReadOnly}
                onValueChange={(v) => onChange(line.item_id, 'waste_qty', v)}
              />
            </div>
          </div>

          {line.waste_qty > 0 && (
            <div className="grid gap-2 rounded-md border border-warning-border bg-warning-soft/40 p-2.5">
              <Label htmlFor={`${idPrefix}-reason`} className="text-xs">
                Alasan rusak/kedaluwarsa ({line.waste_qty} {line.unit_symbol})
              </Label>
              <WasteReasonField
                idPrefix={idPrefix}
                reason={line.waste_reason || ''}
                disabled={isReadOnly}
                missing={wasteMissing}
                onReasonChange={(r) => onChange(line.item_id, 'waste_reason', r)}
              />
            </div>
          )}

          <ShiftFormula line={line} />
        </div>
      )}

      {isNegative && <NegativeClosingWarning value={line.closing_qty} unit={line.unit_symbol} />}
    </article>
  )
}
