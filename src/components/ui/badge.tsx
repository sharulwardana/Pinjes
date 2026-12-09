import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "bg-ink text-canvas",
        secondary: "bg-brand-soft text-brand",
        destructive: "bg-danger/12 text-danger",
        outline: "bg-surface text-ink ring-1 ring-inset ring-line",
        success: "bg-success/12 text-success",
        warning: "bg-warning/20 text-ink ring-1 ring-inset ring-warning/35",
        info: "bg-info/12 text-info",
        accent: "bg-signal text-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
  VariantProps<typeof badgeVariants> { }

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
