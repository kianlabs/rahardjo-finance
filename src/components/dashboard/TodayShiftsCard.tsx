import { Moon, Sun } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { TodayShiftStatus } from '@/lib/dashboard/summary'
import type { PageId } from '@/types/navigation'

const STATUS: Record<TodayShiftStatus['status'], { label: string; variant: 'good' | 'warn' | 'neutral' }> = {
  SUBMITTED: { label: 'Tersubmit', variant: 'good' },
  LOCKED: { label: 'Terkunci', variant: 'good' },
  DRAFT: { label: 'Draf', variant: 'warn' },
  NOT_CREATED: { label: 'Belum dibuat', variant: 'neutral' },
}

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

interface TodayShiftsCardProps {
  shifts: TodayShiftStatus[]
  onNavigate?: (page: PageId) => void
}

export function TodayShiftsCard({ shifts, onNavigate }: TodayShiftsCardProps) {
  const submitted = shifts.filter((s) => s.status === 'SUBMITTED' || s.status === 'LOCKED').length

  return (
    <Card>
      <CardHeader>
        <CardTitle>Shift hari ini</CardTitle>
        <CardDescription>{submitted} dari 2 shift sudah disubmit</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" onClick={() => onNavigate?.('daily')}>
            Laporan harian
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {shifts.map((shift) => {
            const status = STATUS[shift.status]
            const Icon = shift.shiftCode === 'SHIFT_1' ? Sun : Moon
            return (
              <li key={shift.shiftCode} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-[9rem] flex-1">
                  <p className="text-sm font-medium">{shift.shiftName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Barista: {shift.inchargeName}
                    {shift.submittedAt && ` · disubmit ${timeFormatter.format(new Date(shift.submittedAt))}`}
                  </p>
                </div>
                <Badge variant={status.variant}>{status.label}</Badge>
                {shift.status === 'NOT_CREATED' && (
                  <Button variant="outline" size="sm" onClick={() => onNavigate?.('shift')}>
                    Buat
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
