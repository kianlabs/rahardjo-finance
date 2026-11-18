import type { ComponentType } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface AuthInputProps {
  id: string
  label: string
  type?: string
  placeholder: string
  disabled?: boolean
  inputMode?: 'numeric' | 'text'
  maxLength?: number
  autoComplete?: string
  icon: ComponentType<{ className?: string }>
  registration: UseFormRegisterReturn
}

export function AuthInput({
  id,
  label,
  type = 'text',
  placeholder,
  disabled = false,
  inputMode,
  maxLength,
  autoComplete,
  icon: Icon,
  registration,
}: AuthInputProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          type={type}
          inputMode={inputMode}
          maxLength={maxLength}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          className="h-11 pl-9 text-base md:text-sm"
          {...registration}
        />
      </div>
    </div>
  )
}
