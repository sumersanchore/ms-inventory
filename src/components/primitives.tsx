"use client";

import React from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export function StatusPill({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "primary";
  children: React.ReactNode;
}) {
  const cls =
    tone === "success"
      ? "bg-[#E8F5F0] text-[#11664D] border-[#11664D]/20"
      : tone === "warning"
        ? "bg-[#FFF5E5] text-[#A15C05] border-[#A15C05]/20"
        : tone === "danger"
          ? "bg-[#FDECEC] text-[#A12222] border-[#A12222]/20"
          : tone === "primary"
            ? "bg-[#EBF3FC] text-[#0859B6] border-[#0859B6]/20"
            : "bg-slate-100 text-[#526579] border-[#E1E7EF]";
  return (
    <span className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ${cls}`}>
      {children}
    </span>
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
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[4px] bg-[#E1E7EF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#172B40]">
            {screenId}
          </span>
          <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#172B40] leading-tight">
            {title}
          </h1>
          {offlineMode ? <StatusPill tone={modeTone}>{offlineMode}</StatusPill> : null}
        </div>
        {subtitle ? <p className="mt-1 text-[13px] text-[#526579]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">{actions}</div> : null}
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
    <div className="flex flex-col items-center justify-center rounded-[6px] border border-dashed border-[#E1E7EF] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[6px] bg-[#F5F7FA] text-[#526579]">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="text-[15px] font-medium text-[#172B40]">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] text-[#526579]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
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
      className="flex flex-col items-start justify-between gap-3 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A12222]" />
        <div>
          <p className="text-[14px] font-medium text-[#A12222]">{title}</p>
          <p className="text-[13px] text-[#172B40]">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#A12222]/30 bg-white px-3 text-[13px] font-medium text-[#A12222] hover:bg-red-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-9 animate-pulse rounded-[6px] bg-slate-100" />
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
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "success" | "warning" | "danger" | "primary";
  href?: string;
}) {
  const valueClass =
    tone === "success"
      ? "text-[#11664D]"
      : tone === "warning"
        ? "text-[#A15C05]"
        : tone === "danger"
          ? "text-[#A12222]"
          : tone === "primary"
            ? "text-[#0859B6]"
            : "text-[#172B40]";
  const content = (
    <div className="h-full rounded-[6px] border border-[#E1E7EF] bg-white p-4 transition-colors hover:border-[#0859B6]/40">
      <p className="text-[12px] font-medium text-[#526579]">{label}</p>
      <p className={`mt-1.5 text-[22px] font-semibold tabular-nums leading-none ${valueClass}`}>
        {value}
      </p>
      {hint ? <p className="mt-2 text-[12px] text-[#526579]">{hint}</p> : null}
    </div>
  );
  if (href) {
    return (
      <a href={href} className="block h-full">
        {content}
      </a>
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
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-[#14263D]/40 p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-md rounded-[6px] border border-[#E1E7EF] bg-white p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-[16px] font-semibold text-[#172B40]">{title}</h2>
        <p className="mt-2 text-[13px] text-[#526579]">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-9 rounded-[6px] border border-[#E1E7EF] bg-white px-4 text-[13px] font-medium text-[#172B40] hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-9 rounded-[6px] px-4 text-[13px] font-medium text-white disabled:opacity-50 ${
              danger ? "bg-[#A12222] hover:bg-[#871B1B]" : "bg-[#0859B6] hover:bg-[#064B9A]"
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
