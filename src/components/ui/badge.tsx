import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-border bg-transparent text-foreground",
        neutral: "border-border bg-card text-foreground",
        good: "border-success-border bg-success-soft text-success-foreground",
        success: "border-success-border bg-success-soft text-success-foreground",
        warn: "border-warning-border bg-warning-soft text-warning-foreground",
        warning: "border-warning-border bg-warning-soft text-warning-foreground",
        bad: "border-danger-border bg-danger-soft text-danger-foreground",
        destructive: "border-danger-border bg-danger-soft text-danger-foreground",
        info: "border-info-border bg-info-soft text-info-foreground",
        coffee: "border-transparent bg-primary text-primary-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>

// Status badges carry an icon so meaning never depends on color alone.
const STATUS_ICONS: Partial<Record<BadgeVariant, typeof CheckCircle2>> = {
  good: CheckCircle2,
  success: CheckCircle2,
  warn: AlertTriangle,
  warning: AlertTriangle,
  bad: AlertCircle,
  destructive: AlertCircle,
}

type BadgeProps = React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean
    icon?: React.ReactNode
    showDefaultIcon?: boolean
  }

function Badge({
  className,
  variant = "default",
  asChild = false,
  icon,
  showDefaultIcon = true,
  children,
  ...props
}: BadgeProps) {
  const Comp = asChild ? Slot.Root : "span"
  const DefaultIcon = variant ? STATUS_ICONS[variant] : undefined
  const renderedIcon =
    icon !== undefined
      ? icon
      : showDefaultIcon && DefaultIcon
        ? <DefaultIcon aria-hidden="true" />
        : null

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {renderedIcon}
      {children}
    </Comp>
  )
}

export { Badge, badgeVariants }
export type { BadgeProps }
