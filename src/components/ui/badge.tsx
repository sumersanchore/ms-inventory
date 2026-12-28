import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[clamp(0.6875rem,0.08vw+0.66rem,0.75rem)] font-bold leading-5 whitespace-nowrap tracking-[0.01em]",
  {
    variants: {
      tone: {
        neutral: "border-[#E2E2DD] bg-[#EFEFEC] text-[#4B5057]",
        primary: "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81]",
        success: "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81]",
        error: "border-[#F0C9C6] bg-[#FDF2F1] text-[#911C13]",
        warning: "border-[#E7D1AE] bg-[#FBF5EB] text-[#9A5B00]",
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
