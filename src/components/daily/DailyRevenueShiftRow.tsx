import { Badge } from '@/components/ui/badge'
import { formatRupiah, type ShiftRevenueSummary } from '@/lib/daily/revenue'

interface DailyRevenueShiftRowProps {
  shift: ShiftRevenueSummary
}

export function DailyRevenueShiftRow({ shift }: DailyRevenueShiftRowProps) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex items-center gap-2">
        <span>{shift.shiftName}</span>
        {shift.isDraft && <Badge variant="warn">Belum final</Badge>}
      </div>
      {shift.amount === null ? (
        <span className="text-muted-foreground">Belum diisi</span>
      ) : (
        <span className="num">{formatRupiah(shift.amount)}</span>
      )}
    </li>
  )
}
