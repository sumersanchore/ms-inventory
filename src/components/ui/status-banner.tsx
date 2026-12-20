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
  info: "border-[#BDD5F0] bg-[#EDF4FC] text-[#172B40]",
  success: "border-[#B5DFCF] bg-[#E8F5F0] text-[#11664D]",
  error: "border-[#F1BDBD] bg-[#FDECEC] text-[#A12222]",
  offline: "border-[#E9CFA0] bg-[#FFF5E5] text-[#6B3E00]",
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
        "flex items-start gap-3 rounded-[6px] border p-3 text-sm",
        TONE_STYLES[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {description ? <p className="mt-0.5 text-xs opacity-90">{description}</p> : null}
      </div>
    </div>
  );
}
