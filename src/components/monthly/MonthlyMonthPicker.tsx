import { useState } from 'react'
import { CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'

interface MonthlyMonthPickerProps {
  value: string
  onChange: (yearMonth: string) => void
  disabled?: boolean
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function parseYearMonth(value: string): { year: number; month: number } {
  const [yStr, mStr] = value.split('-')
  return { year: Number.parseInt(yStr, 10), month: Number.parseInt(mStr, 10) }
}

function toYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

function shiftMonth(value: string, delta: 1 | -1): string {
  const { year, month } = parseYearMonth(value)
  if (delta === -1 && month === 1) return toYearMonth(year - 1, 12)
  if (delta === 1 && month === 12) return toYearMonth(year + 1, 1)
  return toYearMonth(year, month + delta)
}

export function MonthlyMonthPicker({ value, onChange, disabled }: MonthlyMonthPickerProps) {
  const [open, setOpen] = useState(false)
  const current = parseYearMonth(value)
  const [viewYear, setViewYear] = useState(current.year)

  function handleOpenChange(next: boolean) {
    if (next) setViewYear(current.year)
    setOpen(next)
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="icon"
        className="size-11 md:size-9"
        onClick={() => onChange(shiftMonth(value, -1))}
        disabled={disabled}
        aria-label="Bulan sebelumnya"
      >
        <ChevronLeft />
      </Button>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-11 min-w-44 md:h-9" disabled={disabled} aria-label="Pilih bulan">
            <CalendarIcon className="text-muted-foreground" />
            {formatMonthIndonesian(value)}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="grid w-64 gap-3 p-3" align="center">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon-sm" onClick={() => setViewYear((y) => y - 1)} aria-label="Tahun sebelumnya">
              <ChevronLeft />
            </Button>
            <span className="text-sm font-medium num">{viewYear}</span>
            <Button variant="ghost" size="icon-sm" onClick={() => setViewYear((y) => y + 1)} aria-label="Tahun berikutnya">
              <ChevronRight />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SHORT_MONTHS.map((label, index) => {
              const isSelected = viewYear === current.year && index + 1 === current.month
              return (
                <Button
                  key={label}
                  size="sm"
                  variant={isSelected ? 'default' : 'ghost'}
                  aria-pressed={isSelected}
                  onClick={() => {
                    onChange(toYearMonth(viewYear, index + 1))
                    setOpen(false)
                  }}
                >
                  {label}
                </Button>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>
      <Button
        variant="outline"
        size="icon"
        className="size-11 md:size-9"
        onClick={() => onChange(shiftMonth(value, 1))}
        disabled={disabled}
        aria-label="Bulan berikutnya"
      >
        <ChevronRight />
      </Button>
    </div>
  )
}
