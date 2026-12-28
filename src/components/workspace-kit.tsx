"use client";

import React, { useEffect } from "react";
import { Plus, Search, X, Inbox } from "lucide-react";

/**
 * Clean, reusable slide-over drawer used across the whole app
 * so Create / Edit forms never block the records list.
 */
export function FormDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  width = "max-w-2xl",
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-ds-fade fixed inset-0 z-[75] flex justify-end bg-[#141517]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`flex h-full w-full ${width} flex-col overflow-hidden border-l border-[#E2E2DD] bg-[#FFFFFF] shadow-[var(--shadow-popover)]`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E2DD] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-[#141517]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[13px] font-medium text-[#5A5F66]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E2E2DD] bg-[#FAFAF8] text-[#5A5F66] hover:bg-[#EFEFEC] hover:text-[#141517] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto bg-[#FAFAF8] p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

/**
 * Consistent compact KPI card for unified workspace headers.
 */
export function MiniStat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
}) {
  const valCls =
    tone === "primary"
      ? "text-[#0F4C81]"
      : tone === "success"
        ? "text-[#0F4C81]"
        : tone === "warning"
          ? "text-[#9A5B00]"
          : tone === "danger"
            ? "text-[#B42318]"
            : "text-[#141517]";
  return (
    <div className="rounded-[6px] border border-[#E2E2DD] bg-white px-4 py-3.5">
      <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#5A5F66]">
        {label}
      </div>
      <div className={`mt-1 truncate text-[19px] font-extrabold tracking-[-0.02em] tabular-nums ${valCls}`}>
        {value}
      </div>
      {hint && <div className="mt-0.5 truncate text-[11px] font-medium text-[#5A5F66]">{hint}</div>}
    </div>
  );
}

/**
 * Unified list toolbar with search, filter chips, count badge & primary "+ New" CTA.
 */
export function ListToolbar({
  title,
  count,
  search,
  onSearch,
  searchPlaceholder = "Search…",
  primaryLabel,
  onPrimary,
  chips,
  activeChip,
  onChip,
  extra,
}: {
  title: string;
  count: number;
  search?: string;
  onSearch?: (v: string) => void;
  searchPlaceholder?: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  chips?: { id: string; label: string; count?: number }[];
  activeChip?: string;
  onChip?: (id: string) => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="space-y-3 border-b border-[#E2E2DD] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-[#141517]">
            {title}
          </h2>
          <span className="rounded-full border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 py-0.5 text-[12px] font-bold text-[#4B5057] tabular-nums">
            {count}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {extra}
          {primaryLabel && onPrimary && (
            <button
              type="button"
              onClick={onPrimary}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[5px] bg-[#0F4C81] px-4 text-[14px] font-semibold text-white transition hover:bg-[#0B3A63] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              {primaryLabel}
            </button>
          )}
        </div>
      </div>

      {(onSearch || (chips && chips.length > 0)) && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {onSearch && (
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5F66]" />
              <input
                type="search"
                value={search ?? ""}
                onChange={(e) => onSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-10 w-full rounded-[11px] border border-[#E2E2DD] bg-[#FAFAF8] pl-10 pr-4 text-[13px] font-medium text-[#22252A] focus:border-[#0F4C81] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
              />
            </div>
          )}
          {chips && chips.length > 0 && onChip && (
            <div className="flex flex-wrap gap-1.5">
              {chips.map((c) => {
                const active = activeChip === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChip(c.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition cursor-pointer ${
                      active
                        ? "border-[#141517] bg-[#141517] text-white"
                        : "border-[#E2E2DD] bg-white text-[#4B5057] hover:bg-[#F6F6F4]"
                    }`}
                  >
                    {c.label}
                    {c.count != null && (
                      <span
                        className={`rounded-full px-1.5 text-[10px] font-extrabold tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-[#EFEFEC] text-[#5A5F66]"
                        }`}
                      >
                        {c.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Clean labelled field wrapper for uniform forms across every page.
 */
export function FieldBox({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="flex items-center justify-between gap-2 text-[13px] font-bold text-[#141517]">
        <span>
          {label}
          {required ? " *" : ""}
        </span>
        {hint && <span className="text-[11px] font-medium text-[#5A5F66]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/**
 * Clean empty state inside unified card tables.
 */
export function EmptyRow({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] text-[#94A3B8]">
        <Inbox className="h-6 w-6" strokeWidth={1.75} />
      </div>
      <p className="text-[15px] font-bold text-[#141517]">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] font-medium text-[#5A5F66]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-[11px] bg-[#0F4C81] px-4 text-[13px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {actionLabel}
        </button>
      )}
    </div>
  );
}
