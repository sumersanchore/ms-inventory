import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={cn(
        "flex min-h-[44px] sm:min-h-[38px] w-full rounded-[6px] border border-[#D5DDE6] bg-[#FFFFFF] px-3 py-2 text-sm text-[#172B40] placeholder:text-[#6B7E93] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0859B6] disabled:cursor-not-allowed disabled:bg-[#F5F7FA] disabled:opacity-70",
        className,
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";
