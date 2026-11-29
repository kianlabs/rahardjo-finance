import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { parseQty } from './shiftLineFields'

interface QtyInputProps {
  id?: string
  value: number
  disabled: boolean
  invalid?: boolean
  ariaLabel?: string
  unit?: string
  onValueChange: (value: number) => void
  className?: string
}

function focusNextShiftQty(current: HTMLInputElement) {
  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>('input[data-shift-qty="true"]:not(:disabled)'),
  )
  const index = inputs.indexOf(current)
  if (index >= 0 && index + 1 < inputs.length) {
    inputs[index + 1]?.focus()
  }
}

export function QtyInput({
  id,
  value,
  disabled,
  invalid,
  ariaLabel,
  unit,
  onValueChange,
  className,
}: QtyInputProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => onValueChange(parseQty(e.target.value))
  const handleFocus = (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select()
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      focusNextShiftQty(e.currentTarget)
    }
  }

  const input = (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      enterKeyHint="next"
      step="any"
      min="0"
      data-shift-qty="true"
      disabled={disabled}
      value={value === 0 ? '' : value}
      placeholder="0"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      onChange={handleChange}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      className={cn(
        'num h-12 text-right text-base font-medium md:h-10 md:text-sm',
        unit && 'pr-12',
        className,
      )}
    />
  )

  if (!unit) return input

  return (
    <div className="relative">
      {input}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground"
      >
        {unit}
      </span>
    </div>
  )
}
