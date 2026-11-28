import { ArrowRight, Moon, Sun } from 'lucide-react'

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
  SUBMITTED: { label: 'Selesai ✓', variant: 'good' },
  LOCKED: { label: 'Selesai ✓', variant: 'good' },
  DRAFT: { label: 'Draft', variant: 'warn' },
  NOT_CREATED: { label: 'Belum diisi', variant: 'neutral' },
}

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

function getPrimaryShiftAction(shifts: TodayShiftStatus[]): { label: string; description: string } {
  const draftShift = shifts.find((s) => s.status === 'DRAFT')
  if (draftShift) {
    return {
      label: 'Lanjutkan Draft',
      description: `Lanjutkan pengisian draft ${draftShift.shiftName}`,
    }
  }
  const shift1 = shifts.find((s) => s.shiftCode === 'SHIFT_1')
  if (!shift1 || shift1.status === 'NOT_CREATED') {
    return {
      label: 'Mulai Shift 1',
      description: 'Catat stok masuk, pemakaian, kalibrasi, dan bahan rusak',
    }
  }
  const shift2 = shifts.find((s) => s.shiftCode === 'SHIFT_2')
  if (!shift2 || shift2.status === 'NOT_CREATED') {
    return {
      label: 'Mulai Shift 2',
      description: 'Shift 1 selesai — mulai pencatatan stok Shift 2',
    }
  }
  return {
    label: 'Lihat Laporan Shift',
    description: 'Semua laporan shift hari ini sudah selesai',
  }
}

interface TodayShiftsCardProps {
  shifts: TodayShiftStatus[]
  onNavigate?: (page: PageId) => void
}

export function TodayShiftsCard({ shifts, onNavigate }: TodayShiftsCardProps) {
  const submitted = shifts.filter((s) => s.status === 'SUBMITTED' || s.status === 'LOCKED').length
  const primaryAction = getPrimaryShiftAction(shifts)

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
      <CardContent className="grid gap-4">
        <ul className="divide-y">
          {shifts.map((shift) => {
            const status = STATUS[shift.status]
            const Icon = shift.shiftCode === 'SHIFT_1' ? Sun : Moon
            const rowActionLabel =
              shift.status === 'DRAFT'
                ? 'Lanjutkan Draft'
                : shift.status === 'NOT_CREATED'
                  ? shift.shiftCode === 'SHIFT_1'
                    ? 'Mulai Shift 1'
                    : 'Mulai Shift 2'
                  : null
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
                {rowActionLabel && onNavigate && (
                  <Button
                    variant={shift.status === 'DRAFT' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => onNavigate('shift')}
                  >
                    {rowActionLabel}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
        {onNavigate && (
          <Button
            type="button"
            size="lg"
            onClick={() => onNavigate('shift')}
            className="w-full justify-between"
          >
            <span>{primaryAction.label}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
