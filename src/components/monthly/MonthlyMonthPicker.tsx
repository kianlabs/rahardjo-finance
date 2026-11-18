import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { formatMonthIndonesian } from '../../lib/monthly/dateUtils'

interface MonthlyMonthPickerProps {
  value: string
  onChange: (yearMonth: string) => void
  disabled?: boolean
}

export function MonthlyMonthPicker({ value, onChange, disabled }: MonthlyMonthPickerProps) {
  const handlePrevMonth = () => {
    const [yStr, mStr] = value.split('-')
    const y = Number.parseInt(yStr, 10)
    const m = Number.parseInt(mStr, 10)
    if (m === 1) {
      onChange(`${y - 1}-12`)
      return
    }
    onChange(`${y}-${String(m - 1).padStart(2, '0')}`)
  }

  const handleNextMonth = () => {
    const [yStr, mStr] = value.split('-')
    const y = Number.parseInt(yStr, 10)
    const m = Number.parseInt(mStr, 10)
    if (m === 12) {
      onChange(`${y + 1}-01`)
      return
    }
    onChange(`${y}-${String(m + 1).padStart(2, '0')}`)
  }

  return (
    <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-lg p-1.5 shadow-xs">
      <button
        type="button"
        onClick={handlePrevMonth}
        disabled={disabled}
        aria-label="Bulan Sebelumnya"
        className="p-1.5 text-coffee-700 hover:text-coffee-950 hover:bg-neutral-100 rounded-md transition-colors disabled:opacity-40"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2 px-2">
        <Calendar className="w-4 h-4 text-coffee-600" />
        <span className="text-sm font-semibold text-coffee-950 min-w-36 text-center">
          {formatMonthIndonesian(value)}
        </span>
        <input
          type="month"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          disabled={disabled}
          className="sr-only"
          id="monthly-picker-native"
        />
        <label
          htmlFor="monthly-picker-native"
          className="text-xs text-coffee-600 hover:text-coffee-950 underline cursor-pointer"
        >
          Pilih
        </label>
      </div>

      <button
        type="button"
        onClick={handleNextMonth}
        disabled={disabled}
        aria-label="Bulan Berikutnya"
        className="p-1.5 text-coffee-700 hover:text-coffee-950 hover:bg-neutral-100 rounded-md transition-colors disabled:opacity-40"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  )
}
