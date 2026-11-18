import { Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface ShiftRevenueHeaderProps {
  revenueEntered: boolean
}

export function ShiftRevenueHeader({ revenueEntered }: ShiftRevenueHeaderProps) {
  if (revenueEntered) return <Badge variant="good">Sudah disimpan</Badge>
  return (
    <Badge variant="warn" icon={<Clock aria-hidden="true" />}>
      Belum diisi
    </Badge>
  )
}
