import { AlertTriangle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { ShiftCode } from '@/lib/daily/aggregate'

interface DailyDraftAlertProps {
  draftShiftCodes: ShiftCode[]
}

export function DailyDraftAlert({ draftShiftCodes }: DailyDraftAlertProps) {
  if (draftShiftCodes.length === 0) return null
  const shiftLabels = draftShiftCodes
    .map((code) => (code === 'SHIFT_1' ? 'Shift 1' : 'Shift 2'))
    .join(' dan ')

  return (
    <Alert className="border-warning-border bg-warning-soft text-warning-foreground">
      <AlertTriangle />
      <AlertTitle className="line-clamp-none">{shiftLabels} masih berstatus draft (belum final)</AlertTitle>
      <AlertDescription className="text-warning-foreground/90">
        Data dari shift berstatus draft belum disertakan dalam perhitungan inventaris harian untuk menghindari
        penghitungan ganda.
      </AlertDescription>
    </Alert>
  )
}
