import * as React from 'react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export interface CurrencyInputProps
  extends Omit<React.ComponentProps<typeof Input>, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  /** Raw numeric string or number (e.g. "350000", 350000, or ""). */
  value: string | number | null | undefined
  /** Called with normalized numeric string without thousand separators (e.g. "350000" or ""). */
  onValueChange: (value: string) => void
  /** Allow up to 2 decimal places using Indonesian comma (`,`). Defaults to false (integer Rupiah). */
  allowDecimal?: boolean
}

function formatGroupedDigits(digits: string): string {
  if (!digits) return ''
  const cleaned = digits.replace(/^0+(?=\d)/, '')
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/**
 * Formats a canonical numeric string/number (e.g. "1500000" or "1500.5")
 * into Indonesian thousand-separated display text ("1.500.000" or "1.500,5").
 */
export function formatCurrencyDisplay(
  value: string | number | null | undefined,
  allowDecimal = false,
): string {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : value
  const trimmed = text.trim()
  if (trimmed === '') return ''

  const [rawInt, rawDec] = trimmed.split('.')
  const intDigits = (rawInt ?? '').replace(/\D/g, '')
  const formattedInt = intDigits ? formatGroupedDigits(intDigits) : rawDec !== undefined ? '0' : ''

  if (rawDec !== undefined && (allowDecimal || rawDec.replace(/\D/g, '').length > 0)) {
    const decDigits = rawDec.replace(/\D/g, '').slice(0, 2)
    return `${formattedInt},${decDigits}`
  }

  return formattedInt
}

/**
 * Parses user-typed currency text ("350000", "350.000", "350.000,50")
 * into a clean canonical numeric string ("350000", "350000.50", or "").
 */
export function parseCurrencyInput(raw: string, allowDecimal = false): string {
  const trimmed = raw.trim()
  if (trimmed === '') return ''

  if (allowDecimal) {
    const commaIndex = trimmed.indexOf(',')
    if (commaIndex !== -1) {
      const intPart = trimmed.slice(0, commaIndex).replace(/\D/g, '').replace(/^0+(?=\d)/, '')
      const decPart = trimmed
        .slice(commaIndex + 1)
        .replace(/\D/g, '')
        .slice(0, 2)
      return `${intPart || '0'}.${decPart}`
    }
  }

  const digits = trimmed.replace(/\D/g, '')
  if (digits === '') return ''
  return digits.replace(/^0+(?=\d)/, '')
}

export const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  function CurrencyInput(
    { value, onValueChange, allowDecimal = false, className, inputMode, ...props },
    ref,
  ) {
    const displayValue = formatCurrencyDisplay(value, allowDecimal)

    function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
      const parsed = parseCurrencyInput(event.target.value, allowDecimal)
      onValueChange(parsed)
    }

    return (
      <Input
        ref={ref}
        type="text"
        inputMode={inputMode ?? (allowDecimal ? 'decimal' : 'numeric')}
        autoComplete="off"
        value={displayValue}
        onChange={handleChange}
        className={cn('tabular-nums', className)}
        {...props}
      />
    )
  },
)
