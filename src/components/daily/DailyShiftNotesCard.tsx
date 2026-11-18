import { MessageSquare } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ShiftCode, ShiftSummary } from '@/lib/daily/aggregate'

interface DailyShiftNotesCardProps {
  shifts: Record<ShiftCode, ShiftSummary>
}

const NOTE_SLOTS: { code: ShiftCode; label: string; empty: string }[] = [
  { code: 'SHIFT_1', label: 'Shift 1 (pagi)', empty: 'Tidak ada catatan untuk Shift 1.' },
  { code: 'SHIFT_2', label: 'Shift 2 (sore – malam)', empty: 'Tidak ada catatan untuk Shift 2.' },
]

export function DailyShiftNotesCard({ shifts }: DailyShiftNotesCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Catatan shift harian</CardTitle>
        <CardDescription>Catatan yang dilaporkan oleh masing-masing incharge shift</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {NOTE_SLOTS.map(({ code, label, empty }) => {
          const notes = shifts[code]?.notes?.trim()
          return (
            <div key={code} className="grid gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
              <div className="flex items-center gap-2 font-medium">
                <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
                {label}
              </div>
              <p
                className={
                  notes ? 'leading-relaxed whitespace-pre-wrap' : 'text-muted-foreground'
                }
              >
                {notes ? shifts[code].notes : empty}
              </p>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
