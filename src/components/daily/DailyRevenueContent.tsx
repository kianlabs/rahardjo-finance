import { formatRupiah, type DailyRevenueSummary } from '@/lib/daily/revenue'
import { DailyRevenueShiftRow } from './DailyRevenueShiftRow'

interface DailyRevenueContentProps {
  revenue: DailyRevenueSummary
}

export function DailyRevenueContent({ revenue }: DailyRevenueContentProps) {
  return (
    <div className="grid text-sm">
      <ul className="divide-y border-b">
        {revenue.shifts.map((shift) => (
          <DailyRevenueShiftRow key={shift.shiftCode} shift={shift} />
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 pt-3">
        <span className="font-medium">Total omzet (shift final saja)</span>
        <span className="text-base font-semibold num">{formatRupiah(revenue.totalFinal)}</span>
      </div>
    </div>
  )
}
