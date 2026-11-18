import { Clock, FileEdit, Lock, Moon, Sun, User } from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import type { ShiftCode, ShiftStatus, ShiftSummary } from '@/lib/daily/aggregate'
import { formatRupiah, type ShiftRevenueSummary } from '@/lib/daily/revenue'

interface ShiftStatusCardProps {
  shiftCode: ShiftCode
  summary?: ShiftSummary
  revenueSummary?: ShiftRevenueSummary
  showRevenue: boolean
}

const STATUS: Record<ShiftStatus, { label: string; variant: BadgeProps['variant']; icon?: typeof Clock }> = {
  NOT_CREATED: { label: 'Belum dibuat', variant: 'neutral', icon: Clock },
  DRAFT: { label: 'Draft berjalan', variant: 'warn', icon: FileEdit },
  SUBMITTED: { label: 'Terkirim', variant: 'good' },
  LOCKED: { label: 'Terkunci', variant: 'secondary', icon: Lock },
}

const SHIFT_META: Record<ShiftCode, { title: string; hours: string; description: string; icon: typeof Sun }> = {
  SHIFT_1: {
    title: 'Shift 1 (pagi)',
    hours: '07:00 – 15:00',
    description: 'Buka bar, cek stok awal & kalibrasi pagi',
    icon: Sun,
  },
  SHIFT_2: {
    title: 'Shift 2 (sore / malam)',
    hours: '15:00 – 23:00',
    description: 'Operasional sore & penutupan kasir malam',
    icon: Moon,
  },
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

export function ShiftStatusCard({ shiftCode, summary, revenueSummary, showRevenue }: ShiftStatusCardProps) {
  const meta = SHIFT_META[shiftCode]
  const status = STATUS[summary?.status ?? 'NOT_CREATED']
  const StatusIcon = status.icon
  const ShiftIcon = meta.icon
  const amount = revenueSummary?.amount

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShiftIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {meta.title}
        </CardTitle>
        <CardDescription>
          <span className="num">{meta.hours}</span> · {meta.description}
        </CardDescription>
        <CardAction>
          <Badge variant={status.variant} icon={StatusIcon ? <StatusIcon aria-hidden="true" /> : undefined}>
            {status.label}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-muted-foreground">
            <User className="size-4" aria-hidden="true" />
            Barista jaga
          </span>
          <span className="font-medium">{summary?.inchargeName || 'Belum ada data'}</span>
        </div>
        {summary?.submittedAt && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Dikirim</span>
            <span className="num">{formatTime(summary.submittedAt)} WIB</span>
          </div>
        )}
        {showRevenue && (
          <>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">Setoran omzet kasir</span>
              <div className="flex items-center gap-2">
                {revenueSummary?.isDraft && <Badge variant="warn">Belum final</Badge>}
                {amount != null && !revenueSummary?.isDraft && <Badge variant="good">Final</Badge>}
                <span className="text-base font-semibold num">
                  {amount !== null && amount !== undefined ? formatRupiah(amount) : '—'}
                </span>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
