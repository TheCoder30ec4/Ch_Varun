import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../../lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-white/10 text-white hover:bg-white/20",
        accent: "border-transparent bg-[var(--color-accent)]/15 text-[var(--color-accent)]",
        destructive: "border-transparent bg-red-500/15 text-red-400",
        outline: "border-white/20 text-white/70",
        success: "border-transparent bg-green-500/15 text-green-400",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
