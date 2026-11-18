import { AlertCircle, AlertTriangle, CheckCircle2, Minus } from 'lucide-react'
import type { MonthlyStatus } from '../../lib/monthly/types'
import { getStatusLabel } from '../../lib/monthly/status'

interface MonthlyStatusBadgeProps {
  status: MonthlyStatus
}

export function MonthlyStatusBadge({ status }: MonthlyStatusBadgeProps) {
  const label = getStatusLabel(status)

  if (status === 'OVER_LIMIT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-status-red border border-red-200">
        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
        <span>{label}</span>
      </span>
    )
  }

  if (status === 'WARNING') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-status-amber border border-amber-200">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>{label}</span>
      </span>
    )
  }

  if (status === 'SAFE') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-status-green border border-green-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />
        <span>{label}</span>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-coffee-700 border border-neutral-200">
      <Minus className="w-3 h-3 text-coffee-500 shrink-0" />
      <span>{label}</span>
    </span>
  )
}
