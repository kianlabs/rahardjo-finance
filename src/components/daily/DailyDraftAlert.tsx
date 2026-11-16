import { AlertTriangle } from 'lucide-react';

import type { ShiftCode } from '../../lib/daily/aggregate';

interface DailyDraftAlertProps {
  draftShiftCodes: ShiftCode[];
}

export function DailyDraftAlert({ draftShiftCodes }: DailyDraftAlertProps) {
  if (draftShiftCodes.length === 0) return null;

  const shiftLabels = draftShiftCodes
    .map((code) => (code === 'SHIFT_1' ? 'Shift 1' : 'Shift 2'))
    .join(' dan ');

  return (
    <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs sm:text-sm">
      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-amber-950">
          Perhatian: {shiftLabels} masih berstatus Draft (belum final)
        </p>
        <p className="mt-0.5 text-amber-800 text-xs">
          Data dari shift berstatus draft belum disertakan dalam perhitungan inventaris harian untuk menghindari penghitungan ganda.
        </p>
      </div>
    </div>
  );
}
