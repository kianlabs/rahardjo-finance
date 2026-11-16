import type { MonthlyStatus } from '../../lib/monthly/types'
import { getStatusLabel } from '../../lib/monthly/status'

interface MonthlyStatusBadgeProps {
  status: MonthlyStatus
}

export function MonthlyStatusBadge({ status }: MonthlyStatusBadgeProps) {
  const label = getStatusLabel(status)

  if (status === 'OVER_LIMIT') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-status-red border border-red-200">
        {label}
      </span>
    )
  }

  if (status === 'WARNING') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-status-amber border border-amber-200">
        {label}
      </span>
    )
  }

  if (status === 'SAFE') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-status-green border border-green-200">
        {label}
      </span>
    )
  }

  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-cream-200 text-coffee-700 border border-cream-300">
      {label}
    </span>
  )
}
