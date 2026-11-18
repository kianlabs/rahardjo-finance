import { useState } from 'react'
import { CalendarIcon } from 'lucide-react'
import { id as localeId } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { getTodayDateString } from '@/lib/daily/aggregate'

interface DailyDatePickerProps {
  value: string
  onChange: (date: string) => void
  disabled?: boolean
}

/** "2026-11-18" -> local Date, or undefined when the string is not a valid ISO date. */
function parseIsoDate(value: string): Date | undefined {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return undefined
  return new Date(year, month - 1, day)
}

const displayFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function DailyDatePicker({ value, onChange, disabled }: DailyDatePickerProps) {
  const [open, setOpen] = useState(false)
  const selected = parseIsoDate(value)
  const isToday = value === getTodayDateString()

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            disabled={disabled}
            aria-label="Pilih tanggal laporan"
            className="h-11 min-w-56 justify-start font-normal md:h-9"
          >
            <CalendarIcon className="text-muted-foreground" />
            {selected ? displayFormatter.format(selected) : 'Pilih tanggal'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            locale={localeId}
            selected={selected}
            defaultMonth={selected}
            onSelect={(date) => {
              if (!date) return
              onChange(getTodayDateString(date))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      <Button
        variant="secondary"
        className="h-11 md:h-9"
        onClick={() => onChange(getTodayDateString())}
        disabled={disabled || isToday}
      >
        Hari ini
      </Button>
    </div>
  )
}
