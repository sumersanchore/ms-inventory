import * as React from "react";
import { AlertCircle, CheckCircle2, Info, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatusBannerProps {
  tone: "info" | "success" | "error" | "offline";
  title: string;
  description?: string;
  className?: string;
}

const TONE_STYLES: Record<StatusBannerProps["tone"], string> = {
  info: "border-[#BFDBFE] bg-[#EFF6FF] text-[#0F172A]",
  success: "border-[#A7F3D0] bg-[#ECFDF5] text-[#11664D]",
  error: "border-[#FECACA] bg-[#FEF2F2] text-[#B71C1C]",
  offline: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
};

const ICON_BOX: Record<StatusBannerProps["tone"], string> = {
  info: "bg-[#DBEAFE] text-[#0057A8]",
  success: "bg-[#D1FAE5] text-[#11664D]",
  error: "bg-[#FEE2E2] text-[#D32F2F]",
  offline: "bg-[#FEF3C7] text-[#92400E]",
};

export function StatusBanner({
  tone,
  title,
  description,
  className,
}: StatusBannerProps): React.JSX.Element {
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "error"
        ? AlertCircle
        : tone === "offline"
          ? WifiOff
          : Info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-[16px] border p-4 text-[14px] font-medium",
        TONE_STYLES[tone],
        className,
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]",
          ICON_BOX[tone],
        )}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="font-bold leading-snug">{title}</p>
        {description ? (
          <p className="mt-0.5 text-[13px] font-medium opacity-90">{description}</p>
        ) : null}
      </div>
    </div>
  );
}
