import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

interface CardProps {
  title?: string
  subtitle?: string
  children: ReactNode
  className?: string
  action?: ReactNode
  badge?: ReactNode
}

/** Section card with an optional header row; shares styling with ui/card. */
export function Card({ title, subtitle, children, className, action, badge }: CardProps) {
  const hasHeader = Boolean(title || action || badge)

  return (
    <section className={cn('rounded-xl border bg-card text-card-foreground shadow-xs', className)}>
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4 md:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {title && <h2 className="font-semibold leading-none tracking-tight">{title}</h2>}
              {badge}
            </div>
            {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className="p-5 md:p-6">{children}</div>
    </section>
  )
}
