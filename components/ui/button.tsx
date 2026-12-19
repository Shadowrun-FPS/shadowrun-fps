import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Shadow, spring press and focus outline come from `.btn` in app/globals.css.
// The `disabled:hover:` classes stop a disabled button changing colour under the pointer.
const buttonVariants = cva(
  "btn inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-medium [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "btn-raised bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80 disabled:hover:bg-primary",
        destructive:
          "btn-raised bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80 disabled:hover:bg-destructive",
        outline:
          "btn-raised border border-border/80 bg-background/80 hover:bg-accent/80 hover:text-accent-foreground disabled:hover:bg-background/80 disabled:hover:text-inherit",
        secondary:
          "btn-raised bg-secondary text-secondary-foreground hover:bg-secondary/70 active:bg-secondary/60 disabled:hover:bg-secondary",
        ghost:
          "hover:bg-accent/70 hover:text-accent-foreground active:bg-accent/50 disabled:hover:bg-transparent disabled:hover:text-inherit",
        link: "text-primary underline-offset-4 hover:underline active:![scale:1]",
        // The one Download look: brightens and lifts a pixel, and the icon nudges down.
        // "Buy on Xbox" borrows it too, so the pair on the home page behaves alike.
        download:
          "btn-raised bg-primary text-primary-foreground hover:-translate-y-px hover:brightness-110 active:translate-y-0 active:brightness-100 motion-reduce:hover:translate-y-0 [&_svg]:transition-transform [&_svg]:duration-200 [&:hover_svg]:translate-y-0.5 motion-reduce:[&_svg]:transition-none motion-reduce:[&:hover_svg]:translate-y-0",
      },
      size: {
        default: "h-11 px-4 py-2",
        sm: "h-9 px-3",
        lg: "h-11 px-8",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
