import { useState } from 'react'
import { HelpCircle } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export interface FormulaTooltipProps {
  title: string
  formula: string
  description?: string
  label?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
}

/** Accessible, keyboard-focusable and tap-friendly formula explanation trigger. */
export function FormulaTooltip({
  title,
  formula,
  description,
  label,
  side = 'top',
  className,
}: FormulaTooltipProps) {
  const [open, setOpen] = useState(false)

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label ?? `Penjelasan rumus ${title}`}
          onClick={(event) => {
            event.stopPropagation()
            setOpen((prev) => !prev)
          }}
          className={cn(
            'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          <HelpCircle className="size-3.5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={6} className="max-w-xs space-y-1 p-2.5 text-left">
        <p className="font-semibold leading-snug">{title}</p>
        <p className="font-mono text-[11px] leading-snug opacity-95">Rumus: {formula}</p>
        {description && <p className="text-[11px] leading-snug opacity-85">{description}</p>}
      </TooltipContent>
    </Tooltip>
  )
}
