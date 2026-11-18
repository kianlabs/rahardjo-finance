import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { EmptyState } from '@/components/ui/states'
import { cn } from '@/lib/utils'
import type { MonthlyItemUsage } from '@/lib/monthly/types'

interface MonthlyLimitWatchCardProps {
  items: MonthlyItemUsage[]
}

const qty = (value: number) => value.toLocaleString('id-ID')

function LimitRow({ item }: { item: MonthlyItemUsage }) {
  const isOver = item.status === 'OVER_LIMIT'
  const percent = item.percentageOfLimit
  return (
    <li className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{item.itemName}</span>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground num">
            {qty(item.totalUsage)}
            {item.monthlyUsageLimit !== null && ` / ${qty(item.monthlyUsageLimit)}`} {item.unitSymbol}
          </span>
          <Badge variant={isOver ? 'bad' : 'warn'}>{isOver ? 'Melebihi batas' : 'Mendekati batas'}</Badge>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Progress
          value={Math.min(percent ?? 0, 100)}
          aria-label={`Pemakaian ${item.itemName} terhadap batas`}
          className={cn(
            'h-2 bg-muted',
            isOver ? '[&_[data-slot=progress-indicator]]:bg-danger' : '[&_[data-slot=progress-indicator]]:bg-warning',
          )}
        />
        <span
          className={cn(
            'w-16 text-right text-sm font-medium num',
            isOver ? 'text-danger-foreground' : 'text-warning-foreground',
          )}
        >
          {percent !== null ? `${percent.toFixed(1)}%` : '-'}
        </span>
      </div>
    </li>
  )
}

export function MonthlyLimitWatchCard({ items }: MonthlyLimitWatchCardProps) {
  const sorted = [...items].sort((a, b) => (b.percentageOfLimit ?? 0) - (a.percentageOfLimit ?? 0))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pemakaian vs batas bulanan</CardTitle>
        <CardDescription>
          {items.length === 0
            ? 'Bahan baku yang mendekati atau melebihi batas kuota pemakaian bulanan'
            : `${items.length} bahan mendekati atau melebihi batas kuota bulan ini`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <EmptyState
            title="Tidak ada bahan yang mendekati batas kuota"
            description="Belum ada bahan yang mendekati atau melebihi batas kuota bulan ini."
          />
        ) : (
          <ul className="grid gap-4">
            {sorted.map((item) => (
              <LimitRow key={item.itemId} item={item} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
