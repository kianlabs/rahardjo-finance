import { useId } from 'react'
import { AlertCircle, Lock } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { roundQty, type ShiftLineInput } from '@/lib/shift/calc'
import { cn } from '@/lib/utils'
import { ClosingValue } from './ClosingValue'
import { NegativeClosingWarning } from './NegativeClosingWarning'
import { QtyInput } from './QtyInput'
import { ShiftFormula } from './ShiftFormula'
import { isWasteReasonMissing, NUMERIC_FIELDS, type ShiftLineChangeHandler } from './shiftLineFields'
import { WasteReasonField } from './WasteReasonField'

// Lets "Rusak/Kedaluwarsa" wrap after the slash on narrow cards instead of mid-word.
function withSlashBreaks(label: string) {
  return label.split('/').flatMap((part, i) => (i === 0 ? [part] : ['/', <wbr key={i} />, part]))
}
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
  const isNegative = line.closing_qty < 0
  const wasteMissing = isWasteReasonMissing(line)
  const showOpeningInput = canEditOpening && !isReadOnly

  return (
    <article
      className={cn(
        'grid gap-4 rounded-lg border bg-card p-4 shadow-xs',
        (error || isNegative) && 'border-danger-border',
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-medium leading-snug">{line.item_name || line.item_code}</h4>
          <p className="text-xs text-muted-foreground">
            {line.item_code} · {line.unit_symbol || '-'}
          </p>
        </div>
        <div className="grid shrink-0 justify-items-end gap-0.5">
          <span className="text-xs text-muted-foreground">Stok akhir</span>
          <ClosingValue value={line.closing_qty} unit={line.unit_symbol} />
        </div>
      </header>

      {error && (
        <p className="flex items-start gap-2 text-sm text-danger-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 gap-1.5">
          {showOpeningInput ? (
            <>
              <Label htmlFor={`${idPrefix}-opening_qty`}>Stok awal</Label>
              <QtyInput
                id={`${idPrefix}-opening_qty`}
                value={line.opening_qty}
                disabled={isReadOnly}
                onValueChange={(v) => onChange(line.item_id, 'opening_qty', v)}
              />
              <span className="text-xs text-muted-foreground">{openingHint}</span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1 text-sm font-medium">
                <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
                Stok awal
              </span>
              <div
                data-testid="opening-qty"
                className="num flex h-11 items-center justify-end rounded-md border bg-muted px-3 text-base text-muted-foreground"
              >
                {line.opening_qty}
              </div>
              <span className="text-xs text-muted-foreground">{openingHint}</span>
            </>
          )}
        </div>
        {NUMERIC_FIELDS.map(({ field, label, hint }) => {
          const value =
            field === 'incoming_1_qty'
              ? roundQty((line.incoming_1_qty || 0) + (line.incoming_2_qty || 0))
              : line[field]
          return (
            <div key={field} className="grid min-w-0 gap-1.5">
              <Label htmlFor={`${idPrefix}-${field}`}>
                <span className="min-w-0 [overflow-wrap:anywhere]">{withSlashBreaks(label)}</span>
              </Label>
              <QtyInput
                id={`${idPrefix}-${field}`}
                value={value}
                disabled={isReadOnly}
                onValueChange={(v) => onChange(line.item_id, field, v)}
              />
              <span className="text-xs text-muted-foreground">{hint}</span>
            </div>
          )
        })}
      </div>

      {line.waste_qty > 0 && (
        <div className="grid gap-2 rounded-md border border-warning-border bg-warning-soft/40 p-3">
          <Label htmlFor={`${idPrefix}-reason`}>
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

      {isNegative && <NegativeClosingWarning value={line.closing_qty} unit={line.unit_symbol} />}
      <ShiftFormula line={line} />
    </article>
  )
}
