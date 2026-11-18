import { Clock, FileEdit, Lock, Send } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { ShiftReportStatus } from '@/lib/shift/calc'

interface ShiftStatusBadgeProps {
  hasReport: boolean
  status: ShiftReportStatus | null
}

export function ShiftStatusBadge({ hasReport, status }: ShiftStatusBadgeProps) {
  if (!hasReport) {
    return (
      <Badge variant="neutral" icon={<Clock aria-hidden="true" />}>
        Belum dibuat
      </Badge>
    )
  }
  if (status === 'SUBMITTED') {
    return (
      <Badge variant="good" icon={<Send aria-hidden="true" />}>
        Sudah dikirim
      </Badge>
    )
  }
  if (status === 'LOCKED') {
    return (
      <Badge variant="secondary" icon={<Lock aria-hidden="true" />}>
        Terkunci
      </Badge>
    )
  }
  return (
    <Badge variant="warn" icon={<FileEdit aria-hidden="true" />}>
      Draf
    </Badge>
  )
}
