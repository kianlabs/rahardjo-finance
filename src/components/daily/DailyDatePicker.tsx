import { Calendar } from 'lucide-react';

import { getTodayDateString } from '../../lib/daily/aggregate';

interface DailyDatePickerProps {
  value: string;
  onChange: (date: string) => void;
  disabled?: boolean;
}

export function DailyDatePicker({ value, onChange, disabled }: DailyDatePickerProps) {
  const handleTodayClick = () => {
    onChange(getTodayDateString());
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl">
      <div className="flex items-center gap-2 text-coffee-950 font-medium text-sm">
        <Calendar className="w-4 h-4 text-coffee-700" />
        <span>Pilih Tanggal Laporan:</span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="px-3 py-1.5 text-sm bg-white border border-neutral-200 rounded-lg text-coffee-900 focus:outline-none focus:ring-2 focus:ring-coffee-700 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleTodayClick}
          disabled={disabled}
          className="px-3 py-1.5 text-xs font-semibold bg-coffee-800 text-cream-50 rounded-lg hover:bg-coffee-900 transition-colors disabled:opacity-50"
        >
          Hari Ini
        </button>
      </div>
    </div>
  );
}
