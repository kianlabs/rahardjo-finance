import { Minus } from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { getStatusLabel } from '@/lib/monthly/status'
import type { MonthlyStatus } from '@/lib/monthly/types'

interface MonthlyStatusBadgeProps {
  status: MonthlyStatus
}

const VARIANT: Record<MonthlyStatus, BadgeProps['variant']> = {
  OVER_LIMIT: 'bad',
  WARNING: 'warn',
  SAFE: 'good',
  NO_LIMIT: 'neutral',
}

export function MonthlyStatusBadge({ status }: MonthlyStatusBadgeProps) {
  return (
    <Badge
      variant={VARIANT[status]}
      icon={status === 'NO_LIMIT' ? <Minus aria-hidden="true" /> : undefined}
      className={status === 'NO_LIMIT' ? 'text-muted-foreground' : undefined}
    >
      {getStatusLabel(status)}
    </Badge>
  )
}
