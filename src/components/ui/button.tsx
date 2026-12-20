import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0859B6] disabled:pointer-events-none disabled:opacity-50 min-h-[44px] sm:min-h-[38px] px-4 py-2 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-[#0859B6] text-white hover:bg-[#064792]",
        secondary:
          "border border-[#D5DDE6] bg-[#FFFFFF] text-[#172B40] hover:bg-[#EEF2F6]",
        ghost: "text-[#172B40] hover:bg-[#EEF2F6]",
        danger: "bg-[#A12222] text-white hover:bg-[#841B1B]",
      },
      size: {
        sm: "min-h-[36px] px-3 text-xs",
        md: "min-h-[44px] sm:min-h-[38px] px-4 text-sm",
        lg: "min-h-[44px] px-5 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
