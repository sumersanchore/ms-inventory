import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  size?: "md" | "lg";
}

export function Card({
  className,
  interactive = false,
  size = "md",
  ...props
}: CardProps): React.JSX.Element {
  return (
    <div
      className={cn(
        "border border-[#E2E8F0] bg-[#FFFFFF] text-[#1E293B] shadow-[var(--shadow-card)]",
        size === "lg" ? "rounded-[18px]" : "rounded-[16px]",
        interactive && "ds-card-interactive",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element {
  return <div className={cn("flex flex-col gap-1.5 p-5 sm:p-6", className)} {...props} />;
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>): React.JSX.Element {
  return (
    <h2
      className={cn(
        "text-[clamp(1.125rem,0.6vw+0.9rem,1.5rem)] font-bold tracking-[-0.04em] leading-tight text-[#0F172A]",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.JSX.Element {
  return (
    <p
      className={cn("text-[14px] font-medium leading-relaxed text-[#64748B]", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element {
  return <div className={cn("px-5 pb-5 sm:px-6 sm:pb-6", className)} {...props} />;
}
