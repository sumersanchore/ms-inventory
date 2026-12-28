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
  info: "border-[#C5D6E6] bg-[#EEF3F8] text-[#141517]",
  success: "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81]",
  error: "border-[#F0C9C6] bg-[#FDF2F1] text-[#911C13]",
  offline: "border-[#E7D1AE] bg-[#FBF5EB] text-[#9A5B00]",
};

const ICON_BOX: Record<StatusBannerProps["tone"], string> = {
  info: "bg-[#DCE6F0] text-[#0F4C81]",
  success: "bg-[#D1FAE5] text-[#0F4C81]",
  error: "bg-[#FEE2E2] text-[#B42318]",
  offline: "bg-[#FEF3C7] text-[#9A5B00]",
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
        "flex items-start gap-3 rounded-[6px] border p-4 text-[14px] font-medium",
        TONE_STYLES[tone],
        className,
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px]",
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
