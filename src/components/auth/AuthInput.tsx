import type { ComponentType } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'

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
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-coffee-800 mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <Icon className="w-4 h-4 text-coffee-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          maxLength={maxLength}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-cream-200 bg-cream-50/50 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-all disabled:opacity-60"
          {...registration}
        />
      </div>
    </div>
  )
}
