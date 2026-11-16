import { formatRupiah, type ShiftRevenueSummary } from '../../lib/daily/revenue';
interface DailyRevenueShiftRowProps {
  shift: ShiftRevenueSummary;
}
export function DailyRevenueShiftRow({ shift }: DailyRevenueShiftRowProps) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 text-xs">
      <div className="space-y-0.5">
        <div className="font-medium text-coffee-950">{shift.shiftName}</div>
        {shift.isDraft && <div className="text-[10px] font-semibold text-amber-800">belum final</div>}
      </div>
      <div className="font-mono text-coffee-950 text-right">
        {shift.amount === null ? (
          <span className="font-sans text-coffee-600">Belum diisi</span>
        ) : (
          formatRupiah(shift.amount)
        )}
      </div>
    </li>
  );
}
