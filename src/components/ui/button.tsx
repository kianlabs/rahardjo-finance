import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B07335] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-[#2B1B14] text-[#FFFDF8] hover:bg-[#3A261C] hover:brightness-[0.92] border border-[#2B1B14]',
        primary:
          'bg-[#2B1B14] text-[#FFFDF8] hover:bg-[#3A261C] border border-[#2B1B14]',
        amber:
          'bg-[#2B1B14] text-[#FFFDF8] hover:bg-[#3A261C] border border-[#2B1B14]',
        secondary:
          'bg-white text-[#2A1A12] hover:bg-white border border-neutral-200',
        outline:
          'border border-neutral-200 bg-white text-[#2A1A12] hover:bg-neutral-50',
        destructive:
          'bg-[#F9DDD8] text-[#8F2A1E] border border-[#F0BCB5] hover:bg-[#F5C7C0]',
        ghost:
          'text-[#2A1A12] hover:bg-white/60 shadow-none border border-transparent',
        link:
          'text-coffee-700 underline-offset-4 hover:underline shadow-none p-0 h-auto min-h-0',
      },
      size: {
        default: 'h-10 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-[10px]',
        sm: 'h-8 min-h-[32px] rounded-[8px] px-3 text-[11px] font-medium',
        lg: 'h-12 min-h-[48px] rounded-[12px] px-6 text-sm font-semibold',
        icon: 'h-10 w-10 min-h-[44px] min-w-[44px] p-0 rounded-[10px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { buttonVariants }
