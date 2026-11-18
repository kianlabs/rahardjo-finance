import type { ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface RevenueAmountFieldProps {
  id: string
  label: string
  icon: ReactNode
  helper: string
  value: string
  placeholder?: string
  onValueChange: (value: string) => void
}

// Rupiah amounts are whole numbers, so the numeric keypad (no decimal key) is used here.
export function RevenueAmountField({
  id,
  label,
  icon,
  helper,
  value,
  placeholder = '0',
  onValueChange,
}: RevenueAmountFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="[&_svg]:size-4 [&_svg]:text-muted-foreground">
        {icon}
        {label}
      </Label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
          Rp
        </span>
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={placeholder}
          aria-describedby={`${id}-helper`}
          className="num h-11 pl-10 text-base font-medium md:text-base"
        />
      </div>
      <p id={`${id}-helper`} className="text-xs text-muted-foreground">
        {helper}
      </p>
    </div>
  )
}
