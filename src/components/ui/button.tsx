import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-semibold cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057A8] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-[#0057A8] text-white shadow-[0_1px_2px_rgba(0,87,168,0.18),0_4px_12px_-4px_rgba(0,87,168,0.28)] hover:bg-[#005097] active:scale-[0.99]",
        cta:
          "bg-[#D32F2F] text-white shadow-[0_1px_2px_rgba(211,47,47,0.18),0_4px_12px_-4px_rgba(211,47,47,0.28)] hover:bg-[#B71C1C] active:scale-[0.99]",
        secondary:
          "border border-[#E2E8F0] bg-[#FFFFFF] text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]",
        soft:
          "bg-[#EFF6FF] text-[#0057A8] border border-[#BFDBFE]/60 hover:bg-[#DBEAFE]",
        ghost:
          "text-[#1E293B] hover:bg-[#F1F5F9] hover:text-[#0F172A]",
        danger:
          "bg-[#D32F2F] text-white shadow-[0_1px_2px_rgba(211,47,47,0.18)] hover:bg-[#B71C1C] active:scale-[0.99]",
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
