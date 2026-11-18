import type { ShiftLineInput } from '@/lib/shift/calc'

interface ShiftFormulaProps {
  line: ShiftLineInput
}

export function ShiftFormula({ line }: ShiftFormulaProps) {
  return (
    <p className="num rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
      {line.opening_qty} awal + {line.incoming_1_qty} masuk 1 + {line.incoming_2_qty} masuk 2 − {line.sold_qty} terjual −{' '}
      {line.calibration_qty} kalibrasi − {line.waste_qty} rusak ={' '}
      <strong className="font-semibold text-foreground">
        {line.closing_qty} {line.unit_symbol}
      </strong>
    </p>
  )
}
