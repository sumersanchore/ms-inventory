import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[clamp(0.6875rem,0.08vw+0.66rem,0.75rem)] font-bold leading-5 whitespace-nowrap tracking-[0.01em]",
  {
    variants: {
      tone: {
        neutral: "border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]",
        primary: "border-[#BFDBFE] bg-[#EFF6FF] text-[#0057A8]",
        success: "border-[#A7F3D0] bg-[#ECFDF5] text-[#11664D]",
        error: "border-[#FECACA] bg-[#FEF2F2] text-[#B71C1C]",
        warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps): React.JSX.Element {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
