import * as React from "react";
import { cn } from "@/lib/utils";

const controlBase =
  "flex w-full rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-3.5 py-2.5 text-[clamp(0.875rem,0.18vw+0.83rem,1rem)] font-medium text-[#22252A] placeholder:text-[#94A3B8] transition-all duration-150 focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12 disabled:cursor-not-allowed disabled:bg-[#FAFAF8] disabled:text-[#5A5F66] disabled:opacity-75";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return <input ref={ref} className={cn(controlBase, "min-h-[44px]", className)} {...props} />;
});
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(controlBase, "min-h-[44px] cursor-pointer pr-9", className)}
      {...props}
    />
  );
});
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return <textarea ref={ref} className={cn(controlBase, "min-h-[96px]", className)} {...props} />;
});
Textarea.displayName = "Textarea";
