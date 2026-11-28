import { ArrowRight, CalendarDays, ClipboardList, type LucideIcon } from 'lucide-react'

import type { DashboardModel } from '@/lib/dashboard/summary'
import { cn } from '@/lib/utils'
import type { PageId } from '@/types/navigation'
import { BaristaChecklistCard } from './BaristaChecklistCard'
import { StockStatusCard } from './StockStatusCard'
import { TodayShiftsCard } from './TodayShiftsCard'
import { WorkQueueCard } from './WorkQueueCard'
import { buildWorkQueue } from './workQueue'

function getPrimaryShiftAction(shifts: DashboardModel['todayShifts']): { label: string; description: string } {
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

interface QuickAction {
  page: PageId
  title: string
  text: string
  icon: LucideIcon
  primary?: boolean
}

interface BaristaDashboardProps {
  model: DashboardModel
  onNavigate?: (page: PageId) => void
}

// Barista view never renders Rupiah figures; finance data stays ADMIN-only.
export function BaristaDashboard({ model, onNavigate }: BaristaDashboardProps) {
  const primaryShiftAction = getPrimaryShiftAction(model.todayShifts)
  const actions: QuickAction[] = [
    {
      page: 'shift',
      title: primaryShiftAction.label,
      text: primaryShiftAction.description,
      icon: ClipboardList,
      primary: true,
    },
    { page: 'daily', title: 'Laporan harian', text: 'Rekap kedua shift hari ini', icon: CalendarDays },
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="grid gap-3 lg:grid-cols-2">
        {actions.map(({ page, title, text, icon: Icon, primary }) => (
          <button
            key={page}
            type="button"
            onClick={() => onNavigate?.(page)}
            className={cn(
              'group flex min-h-24 items-center gap-4 rounded-xl border p-4 text-left shadow-xs transition-colors',
              primary ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-card hover:bg-muted/60',
            )}
          >
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', primary ? 'bg-primary-foreground/15' : 'bg-muted')}>
              <Icon className="size-5" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="font-medium">{title}</span>
              <span className={cn('text-xs', primary ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{text}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <TodayShiftsCard shifts={model.todayShifts} onNavigate={onNavigate} />
        <WorkQueueCard items={buildWorkQueue(model, false)} onNavigate={onNavigate} />
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <BaristaChecklistCard />
        <StockStatusCard stock={model.stock} />
      </div>
    </div>
  )
}
