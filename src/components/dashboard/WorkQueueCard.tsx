import { CheckCircle2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import type { PageId } from '@/types/navigation'
import type { WorkQueueItem, WorkTone } from './workQueue'

const BADGE: Record<WorkTone, 'bad' | 'warn' | 'neutral'> = { bad: 'bad', warn: 'warn', neutral: 'neutral' }

interface WorkQueueCardProps {
  items: WorkQueueItem[]
  onNavigate?: (page: PageId) => void
}

export function WorkQueueCard({ items, onNavigate }: WorkQueueCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Perlu tindakan</CardTitle>
        <CardDescription>
          {items.length > 0
            ? `${items.length} hal menunggu, yang paling mendesak di atas.`
            : 'Tidak ada yang perlu ditindaklanjuti sekarang.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState icon={<CheckCircle2 />} title="Semua stok dan pemakaian normal" />
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.key} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.detail}</p>
                </div>
                <Badge variant={BADGE[item.tone]}>{item.badgeLabel}</Badge>
                <Button variant="outline" size="sm" onClick={() => onNavigate?.(item.actionPage)}>
                  {item.actionLabel}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
