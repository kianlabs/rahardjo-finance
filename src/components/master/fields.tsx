import type { ReactNode } from 'react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface FieldShellProps {
  id: string
  label: string
  required?: boolean
  helper?: string
  children: ReactNode
}

function FieldShell({ id, label, required, helper, children }: FieldShellProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-danger-foreground" aria-hidden="true">*</span>}
      </Label>
      {children}
      {helper && <p className="text-xs text-muted-foreground">{helper}</p>}
    </div>
  )
}

interface TextFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  helper?: string
  placeholder?: string
  inputMode?: 'decimal' | 'tel' | 'text'
  autoFocus?: boolean
}

export function TextField({ id, label, value, onChange, required, helper, placeholder, inputMode, autoFocus }: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} required={required} helper={helper}>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        autoFocus={autoFocus}
        aria-required={required}
        className={inputMode === 'decimal' ? 'num text-base md:text-sm' : 'text-base md:text-sm'}
      />
    </FieldShell>
  )
}

export interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  options: SelectOption[]
  required?: boolean
  helper?: string
}

export function SelectField({ id, label, value, onChange, placeholder, options, required, helper }: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} required={required} helper={helper}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full text-base md:text-sm" aria-required={required}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldShell>
  )
}
