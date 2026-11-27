import { roundQty, type ShiftLineInput } from '@/lib/shift/calc'

interface ShiftFormulaProps {
  line: ShiftLineInput
}

export function ShiftFormula({ line }: ShiftFormulaProps) {
  const incomingQty = roundQty((line.incoming_1_qty || 0) + (line.incoming_2_qty || 0))
  return (
    <p className="num rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
      {line.opening_qty} awal + {incomingQty} masuk − {line.sold_qty} terjual −{' '}
      {line.calibration_qty} kalibrasi − {line.waste_qty} rusak ={' '}
      <strong className="font-semibold text-foreground">
        {line.closing_qty} {line.unit_symbol}
      </strong>
    </p>
  )
}
