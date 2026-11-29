import { useState } from 'react'
import { ChevronDown, ChevronUp, CircleHelp } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface FeatureGuideProps {
  title: string
  summary: string
  steps: string[]
  tip?: string
  defaultOpen?: boolean
  className?: string
}

export function FeatureGuide({
  title,
  summary,
  steps,
  tip,
  defaultOpen = false,
  className,
}: FeatureGuideProps) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className={cn('rounded-lg border bg-muted/25', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-muted/40"
      >
        <span className="flex min-w-0 items-center gap-2">
          <CircleHelp className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="font-medium text-foreground">{title}</span>
          {!open && (
            <span className="hidden truncate text-xs text-muted-foreground sm:inline">
              — {summary}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          <span>{open ? 'Tutup' : 'Lihat panduan'}</span>
          {open ? (
            <ChevronUp className="size-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div className="grid gap-2.5 border-t px-3.5 py-3 text-xs text-muted-foreground sm:text-sm">
          <p className="text-foreground">{summary}</p>
          <ol className="list-decimal space-y-1 pl-5">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {tip && (
            <p className="rounded-md border bg-background/80 px-3 py-2 text-xs text-muted-foreground">
              <strong className="font-medium text-foreground">Catatan:</strong> {tip}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
