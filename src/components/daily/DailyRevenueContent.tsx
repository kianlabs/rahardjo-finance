import { formatRupiah, type DailyRevenueSummary } from '../../lib/daily/revenue';
import { DailyRevenueShiftRow } from './DailyRevenueShiftRow';
interface DailyRevenueContentProps {
  revenue: DailyRevenueSummary;
}
export function DailyRevenueContent({ revenue }: DailyRevenueContentProps) {
  return (
    <div>
      <ul className="divide-y divide-neutral-200 border-b border-neutral-200">
        {revenue.shifts.map((shift) => (
          <DailyRevenueShiftRow key={shift.shiftCode} shift={shift} />
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 pt-3 text-xs">
        <span className="font-semibold text-coffee-800">Total omzet (shift final saja)</span>
        <span className="font-mono text-sm font-semibold text-coffee-950">{formatRupiah(revenue.totalFinal)}</span>
      </div>
    </div>
  );
}
