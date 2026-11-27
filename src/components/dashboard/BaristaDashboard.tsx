import { ArrowRight, CalendarDays, ClipboardList, Package, type LucideIcon } from 'lucide-react'

import type { DashboardModel } from '@/lib/dashboard/summary'
import { cn } from '@/lib/utils'
import type { PageId } from '@/types/navigation'
import { BaristaChecklistCard } from './BaristaChecklistCard'
import { StockStatusCard } from './StockStatusCard'
import { TodayShiftsCard } from './TodayShiftsCard'
import { WorkQueueCard } from './WorkQueueCard'
import { buildWorkQueue } from './workQueue'

interface QuickAction {
  page: PageId
  title: string
  text: string
  icon: LucideIcon
  primary?: boolean
}

const ACTIONS: QuickAction[] = [
  { page: 'shift', title: 'Buat laporan shift', text: 'Catat stok masuk, pemakaian, kalibrasi, dan bahan rusak', icon: ClipboardList, primary: true },
  { page: 'warehouse', title: 'Cek stok', text: 'Stok gudang dan meja bar, ambil ke bar', icon: Package },
  { page: 'daily', title: 'Laporan harian', text: 'Rekap kedua shift hari ini', icon: CalendarDays },
]

interface BaristaDashboardProps {
  model: DashboardModel
  onNavigate?: (page: PageId) => void
}

// Barista view never renders Rupiah figures; finance data stays ADMIN-only.
export function BaristaDashboard({ model, onNavigate }: BaristaDashboardProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="grid gap-3 lg:grid-cols-3">
        {ACTIONS.map(({ page, title, text, icon: Icon, primary }) => (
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
