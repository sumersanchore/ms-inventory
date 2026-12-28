import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[5px] font-semibold cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-[#0F4C81] text-white shadow-[0_1px_2px_rgba(0,87,168,0.18),0_4px_12px_-4px_rgba(0,87,168,0.28)] hover:bg-[#0B3A63] active:scale-[0.99]",
        cta:
          "bg-[#B42318] text-white shadow-[0_1px_2px_rgba(211,47,47,0.18),0_4px_12px_-4px_rgba(211,47,47,0.28)] hover:bg-[#911C13] active:scale-[0.99]",
        secondary:
          "border border-[#E2E2DD] bg-[#FFFFFF] text-[#22252A] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-[#FAFAF8] hover:border-[#C9C9C2]",
        soft:
          "bg-[#EEF3F8] text-[#0F4C81] border border-[#C5D6E6]/60 hover:bg-[#DCE6F0]",
        ghost:
          "text-[#22252A] hover:bg-[#EFEFEC] hover:text-[#141517]",
        danger:
          "bg-[#B42318] text-white shadow-[0_1px_2px_rgba(211,47,47,0.18)] hover:bg-[#911C13] active:scale-[0.99]",
      },
      size: {
        sm: "min-h-[40px] px-3.5 text-[13px]",
        md: "min-h-[44px] px-4 text-[clamp(0.875rem,0.12vw+0.84rem,0.9375rem)]",
        lg: "min-h-[46px] px-6 text-[15px]",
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
