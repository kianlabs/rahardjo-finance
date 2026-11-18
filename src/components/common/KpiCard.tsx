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
  neutral: 'bg-muted text-muted-foreground',
  good: 'bg-success-soft text-success-foreground',
  warn: 'bg-warning-soft text-warning-foreground',
  bad: 'bg-danger-soft text-danger-foreground',
}

export function KpiCard({ label, value, hint, icon: Icon, tone = 'neutral', className }: KpiCardProps) {
  return (
    <Card className={cn('gap-0 py-0', className)}>
      <CardContent className="grid gap-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          {Icon && (
            <span className={cn('flex size-8 items-center justify-center rounded-md', TONE_CLASS[tone])}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="text-2xl font-semibold tracking-tight num">{value}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}
