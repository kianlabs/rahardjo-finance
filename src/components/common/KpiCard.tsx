import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type KpiTone = 'neutral' | 'good' | 'warn' | 'bad'

interface KpiCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  tone?: KpiTone
  className?: string
}

const TONE_CLASS: Record<KpiTone, string> = {
  neutral: 'bg-primary/10 text-primary',
  good: 'bg-success-soft text-success-foreground',
  warn: 'bg-warning-soft text-warning-foreground',
  bad: 'bg-danger-soft text-danger-foreground',
}

const CARD_ACCENT_CLASS: Record<KpiTone, string> = {
  neutral: 'border-t-2 border-t-primary/20',
  good: 'border-t-2 border-t-success/65',
  warn: 'border-t-2 border-t-warning/70',
  bad: 'border-t-2 border-t-danger/70',
}

export function KpiCard({ label, value, hint, icon: Icon, tone = 'neutral', className }: KpiCardProps) {
  return (
    <Card className={cn('gap-0 py-0 max-sm:gap-0 max-sm:py-0', CARD_ACCENT_CLASS[tone], className)}>
      <CardContent className="grid min-w-0 gap-2 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 text-sm font-medium text-muted-foreground">{label}</span>
          {Icon && (
            <span className={cn('flex size-8 items-center justify-center rounded-md', TONE_CLASS[tone])}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="min-w-0 text-lg font-semibold tracking-tight num [overflow-wrap:anywhere] min-[400px]:text-xl sm:text-2xl">{value}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}
