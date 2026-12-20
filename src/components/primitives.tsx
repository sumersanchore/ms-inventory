"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export type PastelTone = "blue" | "emerald" | "amber" | "red" | "slate" | "indigo";

const PASTEL_STYLES: Record<PastelTone, string> = {
  blue: "bg-[#EFF6FF] text-[#0057A8] border border-[#BFDBFE]/60",
  emerald: "bg-[#ECFDF5] text-[#11664D] border border-[#A7F3D0]/60",
  amber: "bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]/70",
  red: "bg-[#FEF2F2] text-[#D32F2F] border border-[#FECACA]/70",
  slate: "bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]",
  indigo: "bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]/60",
};

export function IconBadge({
  tone = "blue",
  size = "md",
  children,
  className = "",
}: {
  tone?: PastelTone;
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
  className?: string;
}) {
  const sz =
    size === "sm"
      ? "h-9 w-9 rounded-[11px]"
      : size === "lg"
        ? "h-12 w-12 rounded-[16px]"
        : "h-10 w-10 rounded-[12px]";
  return (
    <div
      className={`flex shrink-0 items-center justify-center ${sz} ${PASTEL_STYLES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

export function StatusPill({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "primary";
  children: React.ReactNode;
}) {
  const cls =
    tone === "success"
      ? "bg-[#ECFDF5] text-[#11664D] border-[#A7F3D0]"
      : tone === "warning"
        ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
        : tone === "danger"
          ? "bg-[#FEF2F2] text-[#B71C1C] border-[#FECACA]"
          : tone === "primary"
            ? "bg-[#EFF6FF] text-[#0057A8] border-[#BFDBFE]"
            : "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[clamp(0.6875rem,0.08vw+0.66rem,0.75rem)] font-bold leading-5 whitespace-nowrap ${cls}`}
    >
      {children}
    </span>
  );
}

export function SegmentedFilter<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={`ds-segmented ${className}`}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            data-active={active ? "true" : "false"}
            onClick={() => onChange(opt.value)}
            className="ds-segmented-item"
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function PageHeader({
  screenId,
  title,
  subtitle,
  offlineMode,
  actions,
}: {
  screenId: string;
  title: string;
  subtitle?: string;
  offlineMode?: "Online" | "Cached" | "Queue" | "Evidence" | "Mixed" | "Local";
  actions?: React.ReactNode;
}) {
  const modeTone =
    offlineMode === "Queue" || offlineMode === "Local"
      ? "success"
      : offlineMode === "Cached"
        ? "primary"
        : offlineMode === "Mixed" || offlineMode === "Evidence"
          ? "warning"
          : "neutral";

  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#475569] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {screenId}
          </span>
          <h1 className="type-page-title">{title}</h1>
          {offlineMode ? <StatusPill tone={modeTone}>{offlineMode}</StatusPill> : null}
        </div>
        {subtitle ? (
          <p className="mt-1.5 max-w-3xl text-[15px] font-medium leading-relaxed text-[#64748B]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">{actions}</div>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[#CBD5E1] bg-[#FFFFFF] px-6 py-12 text-center shadow-[var(--shadow-card)]">
      <IconBadge tone="slate" size="lg" className="mb-4">
        <Inbox className="h-6 w-6" strokeWidth={1.75} />
      </IconBadge>
      <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[#0F172A]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[14px] font-medium leading-relaxed text-[#64748B]">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-[18px] border border-[#FECACA] bg-[#FEF2F2] p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <IconBadge tone="red" size="md">
          <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
        </IconBadge>
        <div>
          <p className="text-[15px] font-bold text-[#B71C1C]">{title}</p>
          <p className="mt-0.5 text-[14px] font-medium text-[#1E293B]">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[12px] border border-[#FECACA] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#D32F2F] hover:bg-[#FEF2F2] hover:text-[#B71C1C] cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)]">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-11 animate-pulse rounded-[12px] bg-[#F1F5F9]"
            style={{ opacity: Math.max(0.45, 1 - i * 0.1) }}
          />
        ))}
      </div>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = "default",
  href,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "success" | "warning" | "danger" | "primary";
  href?: string;
  icon?: React.ReactNode;
}) {
  const valueClass =
    tone === "success"
      ? "text-[#11664D]"
      : tone === "warning"
        ? "text-[#92400E]"
        : tone === "danger"
          ? "text-[#D32F2F]"
          : tone === "primary"
            ? "text-[#0057A8]"
            : "text-[#0F172A]";
  const badgeTone: PastelTone =
    tone === "success"
      ? "emerald"
      : tone === "warning"
        ? "amber"
        : tone === "danger"
          ? "red"
          : tone === "primary"
            ? "blue"
            : "slate";

  const content = (
    <div
      className={`flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)] ${
        href ? "ds-card-interactive" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-bold leading-snug text-[#64748B]">{label}</p>
        {icon ? <IconBadge tone={badgeTone} size="sm">{icon}</IconBadge> : null}
      </div>
      <div className="mt-3 min-w-0">
        <p className={`break-words text-[clamp(1.375rem,0.9vw+1rem,1.9rem)] font-extrabold leading-tight tracking-[-0.04em] tabular-nums ${valueClass}`}>
          {value}
        </p>
        {hint ? <p className="mt-1.5 text-[13px] font-medium text-[#64748B]">{hint}</p> : null}
      </div>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block h-full focus-visible:rounded-[18px]">
        {content}
      </Link>
    );
  }
  return content;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  danger = false,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="animate-ds-fade fixed inset-0 z-[85] flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="animate-ds-pop w-full max-w-md rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-[20px] font-bold tracking-[-0.03em] text-[#0F172A]">{title}</h2>
        <p className="mt-2 text-[15px] font-medium leading-relaxed text-[#64748B]">
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[44px] rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[44px] rounded-[12px] px-5 text-[14px] font-semibold text-white disabled:opacity-50 cursor-pointer ${
              danger
                ? "bg-[#D32F2F] shadow-[var(--shadow-btn-red)] hover:bg-[#B71C1C]"
                : "bg-[#0057A8] shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function formatInr(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatQtyDisplay(value: string | number | null | undefined, places = 2): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0";
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: places,
  }).format(n);
}
