import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'

import { Money } from '@/components/common/Money'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'
import { formatRupiah } from '@/lib/finance/money'
import { cn } from '@/lib/utils'

/** Input styling shared by finance forms: larger tap target and font on mobile. */
export const fieldInputClass = 'h-11 text-base md:h-9 md:text-sm'

interface FormFieldProps {
  id: string
  label: string
  required?: boolean
  hint?: ReactNode
  className?: string
  children: ReactNode
}

export function FormField({ id, label, required, hint, className, children }: FormFieldProps) {
  return (
    <div className={cn('flex flex-col items-stretch justify-start gap-1.5 self-start', className)}>
      <Label htmlFor={id} className="leading-snug">
        {label}
        {required && (
          <span className="text-danger-foreground" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

/** Exact Rupiah (keeps up to 2 decimals), for ledger-style tables. */
export function Rupiah({ value, className }: { value: number; className?: string }) {
  return <span className={cn('whitespace-nowrap num', className)}>{formatRupiah(value)}</span>
}

/** Rupiah amount, or a muted "Belum dihitung" when the value cannot be computed yet. */
export function MoneyOrPending({ value, negative = false }: { value: number | null | undefined; negative?: boolean }) {
  if (value === null || value === undefined) {
    return <span className="text-sm font-normal text-muted-foreground">Belum dihitung</span>
  }
  if (negative) {
    return (
      <span className="num">
        (<Money value={value} />)
      </span>
    )
  }
  return <Money value={value} />
}
