import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-stone-400',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-stone-900 text-stone-50 hover:bg-stone-900/80',
        secondary:
          'border-transparent bg-stone-100 text-stone-800 hover:bg-stone-200/80',
        destructive:
          'border-transparent bg-red-100 text-red-700 border-red-200',
        outline: 'text-stone-800 border-stone-300',
        success:
          'border-emerald-200 bg-emerald-50 text-emerald-700',
        warning:
          'border-amber-200 bg-amber-50 text-amber-700',
        info:
          'border-sky-200 bg-sky-50 text-sky-700',
        coffee:
          'border-[#3E2C20] bg-[#2B1E16] text-amber-100',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}
