import { Badge } from '@/components/ui/badge'

interface TableCountChipsProps {
  counts: Record<string, number>
  hideEmpty?: boolean
}

export function TableCountChips({ counts, hideEmpty = false }: TableCountChipsProps) {
  const entries = Object.entries(counts).filter(([, count]) => !hideEmpty || count > 0)
  return (
    <div className="flex flex-wrap gap-1.5">
      {entries.map(([table, count]) => (
        <Badge key={table} variant="outline" className="font-normal">
          <span className="font-mono">{table}</span>
          <span className="font-semibold num">{count}</span>
        </Badge>
      ))}
    </div>
  )
}
