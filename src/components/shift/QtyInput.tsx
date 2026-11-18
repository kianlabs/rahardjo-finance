import type { ChangeEvent } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { parseQty } from './shiftLineFields'

interface QtyInputProps {
  id?: string
  value: number
  disabled: boolean
  invalid?: boolean
  ariaLabel?: string
  onValueChange: (value: number) => void
  className?: string
}

export function QtyInput({ id, value, disabled, invalid, ariaLabel, onValueChange, className }: QtyInputProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => onValueChange(parseQty(e.target.value))
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      step="any"
      min="0"
      disabled={disabled}
      value={value === 0 ? '' : value}
      placeholder="0"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      onChange={handleChange}
      className={cn('num h-11 text-right text-base md:text-base', className)}
    />
  )
}
