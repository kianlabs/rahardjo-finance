import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface PinFieldProps {
  id: string
  label: string
  value: string
  autoComplete: 'current-password' | 'new-password'
  error?: string
  disabled: boolean
  autoFocus?: boolean
  onChange: (value: string) => void
}

export function PinField({ id, label, value, autoComplete, error, disabled, autoFocus, onChange }: PinFieldProps) {
  const errorId = `${id}-error`
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        inputMode="numeric"
        maxLength={6}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="num text-base md:text-sm"
      />
      {error && (
        <p id={errorId} className="text-sm text-danger-foreground">
          {error}
        </p>
      )}
    </div>
  )
}
