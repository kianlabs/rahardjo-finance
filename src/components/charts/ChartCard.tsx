import type { ReactNode } from 'react'

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/states'
import { cn } from '@/lib/utils'

interface ChartCardProps {
  title: string
  description?: string
  action?: ReactNode
  footer?: ReactNode
  isLoading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  isEmpty?: boolean
  className?: string
  children: ReactNode
}

export function ChartCard({
  title,
  description,
  action,
  footer,
  isLoading,
  isEmpty,
  emptyTitle = 'Belum ada data',
  emptyDescription,
  className,
  children,
}: ChartCardProps) {
  return (
    <Card className={cn('gap-4', className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex-1">
        {isLoading ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isEmpty ? (
          <EmptyState title={emptyTitle} description={emptyDescription} className="h-[240px]" />
        ) : (
          children
        )}
      </CardContent>
      {footer && !isLoading && (
        <CardFooter className="text-sm text-muted-foreground">{footer}</CardFooter>
      )}
    </Card>
  )
}
