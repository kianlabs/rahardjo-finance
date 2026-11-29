import { useMemo, type ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { ShiftReportStatus, ShiftRow } from '@/lib/shift/calc'
import { ShiftOption } from './ShiftOption'
import { ShiftStatusBadge } from './ShiftStatusBadge'

interface ShiftSelectorProps {
  selectedDate: string
  onChangeDate: (date: string) => void
  shifts: ShiftRow[]
  selectedShiftId: string
  onSelectShiftId: (shiftId: string) => void
  status: ShiftReportStatus | null
  hasReport: boolean
}

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return ''
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function getRelativeDateStr(offsetDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function ShiftSelector({
  selectedDate,
  onChangeDate,
  shifts,
  selectedShiftId,
  onSelectShiftId,
  status,
  hasReport,
}: ShiftSelectorProps) {
  const todayStr = useMemo(() => getRelativeDateStr(0), [])
  const yesterdayStr = useMemo(() => getRelativeDateStr(-1), [])
  const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => onChangeDate(e.target.value)
  const quickDates = [
    { label: 'Hari ini', value: todayStr },
    { label: 'Kemarin', value: yesterdayStr },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Shift & tanggal</CardTitle>
        <CardDescription>Shift 1 dan Shift 2 punya laporan masing-masing.</CardDescription>
        <CardAction>
          <ShiftStatusBadge hasReport={hasReport} status={status} />
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid content-start gap-2">
          <Label htmlFor="shift-date">Tanggal</Label>
          <Input
            id="shift-date"
            type="date"
            value={selectedDate}
            onChange={handleDateChange}
            className="h-11 text-base md:text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{formatDisplayDate(selectedDate)}</p>
            <div className="flex gap-1">
              {quickDates.map((q) => (
                <Button
                  key={q.value}
                  type="button"
                  size="sm"
                  variant={selectedDate === q.value ? 'secondary' : 'ghost'}
                  aria-pressed={selectedDate === q.value}
                  onClick={() => onChangeDate(q.value)}
                >
                  {q.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
        <fieldset className="grid content-start gap-2">
          <legend className="mb-2 text-sm font-medium">Giliran shift</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {shifts.map((s) => (
              <ShiftOption
                key={s.id}
                shift={s}
                isSelected={s.id === selectedShiftId}
                onSelect={() => onSelectShiftId(s.id)}
              />
            ))}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  )
}
