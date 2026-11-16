import { MessageSquare } from 'lucide-react';

import { Card } from '../common/Card';
import type { ShiftCode, ShiftSummary } from '../../lib/daily/aggregate';

interface DailyShiftNotesCardProps {
  shifts: Record<ShiftCode, ShiftSummary>;
}

export function DailyShiftNotesCard({ shifts }: DailyShiftNotesCardProps) {
  const s1 = shifts.SHIFT_1;
  const s2 = shifts.SHIFT_2;

  return (
    <Card
      title="Catatan Shift Harian"
      subtitle="Catatan yang dilaporkan oleh masing-masing incharge shift"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-3.5 bg-cream-100 rounded-lg border border-cream-200">
          <div className="flex items-center gap-1.5 font-semibold text-coffee-950 mb-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-coffee-700" />
            <span>Shift 1 (Pagi)</span>
          </div>
          <p className="text-coffee-700 whitespace-pre-wrap leading-relaxed">
            {s1?.notes?.trim() ? s1.notes : 'Tidak ada catatan untuk Shift 1.'}
          </p>
        </div>

        <div className="p-3.5 bg-cream-100 rounded-lg border border-cream-200">
          <div className="flex items-center gap-1.5 font-semibold text-coffee-950 mb-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-coffee-700" />
            <span>Shift 2 (Sore - Malam)</span>
          </div>
          <p className="text-coffee-700 whitespace-pre-wrap leading-relaxed">
            {s2?.notes?.trim() ? s2.notes : 'Tidak ada catatan untuk Shift 2.'}
          </p>
        </div>
      </div>
    </Card>
  );
}
