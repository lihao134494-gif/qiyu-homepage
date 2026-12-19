import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill text-sm font-medium transition-all duration-200 cursor-pointer disabled:pointer-events-none disabled:opacity-45 active:scale-[0.98]",
  {
    variants: {
      variant: {
        primary: "bg-fg text-canvas hover:opacity-88 shadow-soft",
        secondary:
          "bg-surface-subtle text-fg border border-line hover:border-line-strong hover:bg-surface",
        outline:
          "bg-transparent text-fg border border-line-strong hover:bg-surface-subtle",
        ghost: "bg-transparent text-fg-secondary hover:text-fg hover:bg-surface-subtle",
        accent: "bg-accent text-accent-fg hover:opacity-90",
        danger:
          "bg-danger-soft text-danger border border-danger/25 hover:bg-danger hover:text-canvas",
      },
      size: {
        sm: "h-8 px-3.5 text-xs",
        md: "h-10 px-5 text-sm",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
