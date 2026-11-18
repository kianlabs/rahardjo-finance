import { CheckCircle2, Moon, Sun } from 'lucide-react'
import type { ShiftRow } from '@/lib/shift/calc'
import { cn } from '@/lib/utils'

interface ShiftOptionProps {
  shift: ShiftRow
  isSelected: boolean
  onSelect: () => void
}

function isMorningShift(shift: ShiftRow): boolean {
  const name = shift.name.toLowerCase()
  return shift.code === 'SHIFT_1' || name.includes('pagi') || name.includes('1')
}

export function ShiftOption({ shift, isSelected, onSelect }: ShiftOptionProps) {
  const isMorning = isMorningShift(shift)
  const Icon = isMorning ? Sun : Moon

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        'flex min-h-16 items-center gap-3 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        isSelected ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'bg-card hover:bg-muted/60',
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-sm font-medium">{isMorning ? 'Shift 1 (pagi)' : 'Shift 2 (malam)'}</span>
        <span className="num text-xs text-muted-foreground">
          {shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)} WIB
        </span>
      </span>
      {isSelected && <CheckCircle2 className="size-5 shrink-0 text-primary" aria-label="Dipilih" />}
    </button>
  )
}
