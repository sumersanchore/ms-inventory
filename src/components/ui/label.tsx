import * as React from "react";
import { cn } from "@/lib/utils";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "block text-[13px] font-bold tracking-[-0.01em] text-[#0F172A]",
      className,
    )}
    {...props}
  />
));
Label.displayName = "Label";
