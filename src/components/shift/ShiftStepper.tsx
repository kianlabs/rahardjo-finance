import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ShiftStep {
  label: string
  done: boolean
}

interface ShiftStepperProps {
  steps: ShiftStep[]
}

export function ShiftStepper({ steps }: ShiftStepperProps) {
  const currentIndex = steps.findIndex((s) => !s.done)
  const doneCount = steps.filter((s) => s.done).length

  return (
    <div className="grid gap-3">
      <p className="text-xs text-muted-foreground">
        <span className="num font-medium text-foreground">{doneCount}</span> dari{' '}
        <span className="num">{steps.length}</span> langkah selesai
      </p>
      <ol className={cn('grid gap-1', steps.length === 4 ? 'grid-cols-4' : 'grid-cols-5')}>
        {steps.map((step, i) => {
          const isCurrent = i === currentIndex
          return (
            <li
              key={step.label}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative grid justify-items-center gap-1.5 text-center"
            >
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-3.5 right-1/2 h-px w-full -translate-y-1/2',
                    steps[i - 1].done ? 'bg-primary' : 'bg-border',
                  )}
                />
              )}
              <span
                className={cn(
                  'num relative flex size-7 items-center justify-center rounded-full border text-xs font-medium',
                  step.done && 'border-primary bg-primary text-primary-foreground',
                  !step.done && isCurrent && 'border-primary bg-card text-primary ring-2 ring-primary/20',
                  !step.done && !isCurrent && 'bg-card text-muted-foreground',
                )}
              >
                {step.done ? <Check className="size-3.5" aria-label="Selesai" /> : i + 1}
              </span>
              <span
                className={cn(
                  'line-clamp-3 text-[11px] leading-tight sm:line-clamp-2 sm:text-xs',
                  step.done || isCurrent ? 'font-medium text-foreground' : 'text-muted-foreground',
                )}
              >
                {step.label}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
