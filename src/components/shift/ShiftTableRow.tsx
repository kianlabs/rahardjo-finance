import { useId } from 'react'
import { AlertCircle } from 'lucide-react'
import { TableCell, TableRow } from '@/components/ui/table'
import { roundQty, type ShiftLineInput } from '@/lib/shift/calc'
import { cn } from '@/lib/utils'
import { ClosingValue } from './ClosingValue'
import { QtyInput } from './QtyInput'
import { isWasteReasonMissing, NUMERIC_FIELDS, type ShiftLineChangeHandler } from './shiftLineFields'
import { WasteReasonField } from './WasteReasonField'

export interface ShiftTableRowProps {
  line: ShiftLineInput
  isReadOnly: boolean
  canEditOpening?: boolean
  error?: string
  onChange: ShiftLineChangeHandler
}

export function ShiftTableRow({ line, isReadOnly, canEditOpening = false, error, onChange }: ShiftTableRowProps) {
  const idPrefix = useId()
  const itemName = line.item_name || line.item_code || ''
  const hasWaste = line.waste_qty > 0
  const showOpeningInput = canEditOpening && !isReadOnly

  return (
    <TableRow className={cn('group', error && 'bg-danger-soft/40')}>
      <TableCell className="sticky left-0 z-10 min-w-44 max-w-52 border-r bg-card whitespace-normal group-hover:bg-muted">
        <div className="font-medium leading-snug">{itemName}</div>
        <div className="text-xs text-muted-foreground">
          {line.item_code} · {line.unit_symbol || '-'}
        </div>
        {error && (
          <p className="mt-1 flex items-start gap-1 text-xs text-danger-foreground">
            <AlertCircle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
      </TableCell>
      <TableCell data-testid="opening-qty" className="num px-1.5 text-right align-middle text-muted-foreground">
        {showOpeningInput ? (
          <QtyInput
            value={line.opening_qty}
            disabled={isReadOnly}
            ariaLabel={`Stok awal ${itemName}`}
            onValueChange={(v) => onChange(line.item_id, 'opening_qty', v)}
            className="ml-auto w-24"
          />
        ) : (
          line.opening_qty
        )}
      </TableCell>
      {NUMERIC_FIELDS.map(({ field, label }) => {
        const value =
          field === 'incoming_1_qty'
            ? roundQty((line.incoming_1_qty || 0) + (line.incoming_2_qty || 0))
            : line[field]
        return (
          <TableCell key={field} className="px-1.5">
            <QtyInput
              value={value}
              disabled={isReadOnly}
              ariaLabel={`${label} ${itemName}`}
              onValueChange={(v) => onChange(line.item_id, field, v)}
              className="w-24"
            />
          </TableCell>
        )
      })}
      <TableCell className="min-w-56 whitespace-normal">
        {hasWaste ? (
          <WasteReasonField
            idPrefix={idPrefix}
            reason={line.waste_reason || ''}
            disabled={isReadOnly}
            missing={isWasteReasonMissing(line)}
            onReasonChange={(r) => onChange(line.item_id, 'waste_reason', r)}
          />
        ) : (
          <span className="flex h-11 items-center text-sm text-muted-foreground">{line.waste_reason || 'Tidak ada'}</span>
        )}
      </TableCell>
      <TableCell className="text-right align-middle">
        <ClosingValue value={line.closing_qty} unit={line.unit_symbol} />
      </TableCell>
    </TableRow>
  )
}
