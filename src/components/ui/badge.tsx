import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#B07335]',
  {
    variants: {
      variant: {
        good: 'border-[#CEE4C9] bg-[#E3F0E0] text-[#285A33]',
        success: 'border-[#CEE4C9] bg-[#E3F0E0] text-[#285A33]',
        warning: 'border-[#F3DB98] bg-[#FBEBC2] text-[#6B4600]',
        warn: 'border-[#F3DB98] bg-[#FBEBC2] text-[#6B4600]',
        destructive: 'border-[#F0BCB5] bg-[#F9DDD8] text-[#8F2A1E]',
        bad: 'border-[#F0BCB5] bg-[#F9DDD8] text-[#8F2A1E]',
        neutral: 'border-[#E2D4BF] bg-[#F0E6D6] text-[#2A1A12]',
        default: 'border-[#E2D4BF] bg-[#F0E6D6] text-[#2A1A12]',
        secondary: 'border-[#E2D4BF] bg-[#F0E6D6] text-[#2A1A12]',
        outline: 'border-[#E9DCCB] text-[#2A1A12] bg-transparent',
        info: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]',
        coffee: 'border-[#3E2C20] bg-[#2B1B14] text-[#FAF7F2]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  icon?: React.ReactNode
  showDefaultIcon?: boolean
}

function getDefaultIcon(variant?: string | null) {
  switch (variant) {
    case 'good':
    case 'success':
      return <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
    case 'warning':
    case 'warn':
      return <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
    case 'destructive':
    case 'bad':
      return <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
    default:
      return null
  }
}

export function Badge({
  className,
  variant = 'default',
  icon,
  showDefaultIcon = true,
  children,
  ...props
}: BadgeProps) {
  const renderedIcon =
    icon !== undefined ? icon : showDefaultIcon ? getDefaultIcon(variant) : null

  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {renderedIcon && (
        <span className="inline-flex shrink-0 items-center justify-center -ml-0.5">
          {renderedIcon}
        </span>
      )}
      {children && <span>{children}</span>}
    </div>
  )
}

export { badgeVariants }
