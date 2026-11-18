import { AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface ClosingValueProps {
  value: number
  unit?: string
}

// Negative closing is labelled with text and an icon, never by color alone.
export function ClosingValue({ value, unit }: ClosingValueProps) {
  if (value < 0) {
    return (
      <Badge variant="bad" icon={<AlertTriangle aria-hidden="true" />} className="num text-sm">
        Minus {value} {unit}
      </Badge>
    )
  }
  return (
    <span className="num text-base font-semibold">
      {value} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
    </span>
  )
}
