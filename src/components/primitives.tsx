"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export type PastelTone = "blue" | "emerald" | "amber" | "red" | "slate" | "indigo";

const PASTEL_STYLES: Record<PastelTone, string> = {
  blue: "bg-[#EEF3F8] text-[#0F4C81] border border-[#C5D6E6]/80",
  emerald: "bg-[#EEF3F8] text-[#0F4C81] border border-[#C5D6E6]/80",
  amber: "bg-[#FBF5EB] text-[#9A5B00] border border-[#E7D1AE]/80",
  red: "bg-[#FDF2F1] text-[#B42318] border border-[#F0C9C6]/80",
  slate: "bg-[#EFEFEC] text-[#4B5057] border border-[#E2E2DD]",
  indigo: "bg-[#EBF4F8] text-[#1B5C7A] border border-[#BCD8E6]/80",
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
        ? "h-12 w-12 rounded-[6px]"
        : "h-10 w-10 rounded-[5px]";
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
      ? "bg-[#EEF3F8] text-[#0F4C81] border-[#C5D6E6]"
      : tone === "warning"
        ? "bg-[#FBF5EB] text-[#9A5B00] border-[#E7D1AE]"
        : tone === "danger"
          ? "bg-[#FDF2F1] text-[#B42318] border-[#F0C9C6]"
          : tone === "primary"
            ? "bg-[#EBF4F8] text-[#1B5C7A] border-[#BCD8E6]"
            : "bg-[#EFEFEC] text-[#4B5057] border-[#E2E2DD]";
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

interface HubTab {
  id: string;
  label: string;
  href: string;
  more?: boolean;
}

const WORKSPACE_HUBS: HubTab[][] = [
  // Items & Catalog Hub
  [
    { id: "M01", label: "Items", href: "/app/m01-item" },
    { id: "M02", label: "Rates & Reorder", href: "/app/m02-rates" },
    { id: "M04", label: "Categories", href: "/app/m04-taxonomy" },
    { id: "M06", label: "Units", href: "/app/m06-units" },
    { id: "M03", label: "Variants", href: "/app/m03-variants", more: true },
    { id: "M05", label: "Specs", href: "/app/m05-attributes", more: true },
    { id: "M09", label: "Price Lists", href: "/app/m09-prices", more: true },
  ],
  // Stock & Scanning Hub
  [
    { id: "I01", label: "Current Stock", href: "/app/i01-balances" },
    { id: "I05", label: "Transfers", href: "/app/i05-transfer" },
    { id: "I07", label: "Count", href: "/app/i07-count" },
    { id: "I06", label: "Adjust", href: "/app/i06-adjust" },
    { id: "I02", label: "History", href: "/app/i02-history", more: true },
    { id: "I03", label: "Other Receipt", href: "/app/i03-receipt", more: true },
    { id: "I04", label: "Internal Issue", href: "/app/i04-issue", more: true },
    { id: "I08", label: "Lot / Serial Trace", href: "/app/i08-trace", more: true },
    { id: "I09", label: "Reorder Alerts", href: "/app/i09-reorder", more: true },
    { id: "I10", label: "Labels & Scan", href: "/app/i10-labels", more: true },
  ],
  // Buying Hub
  [
    { id: "P01", label: "Orders", href: "/app/p01-order" },
    { id: "P02", label: "Receive", href: "/app/p02-receive" },
    { id: "P03", label: "Inspect (QC)", href: "/app/p03-inspect" },
    { id: "P04", label: "Bills", href: "/app/p04-bill" },
    { id: "P05", label: "Returns", href: "/app/p05-return", more: true },
    { id: "P06", label: "Vendor Credits", href: "/app/p06-credit", more: true },
  ],
  // Selling Hub
  [
    { id: "S01", label: "Quotes", href: "/app/s01-quote" },
    { id: "S02", label: "Orders", href: "/app/s02-order" },
    { id: "S05", label: "Dispatch", href: "/app/s05-dispatch" },
    { id: "S06", label: "Invoices", href: "/app/s06-invoice" },
    { id: "S03", label: "Shortages", href: "/app/s03-shortage", more: true },
    { id: "S04", label: "Pick & Pack", href: "/app/s04-pack", more: true },
    { id: "S07", label: "Returns", href: "/app/s07-return", more: true },
    { id: "S08", label: "Credit Notes", href: "/app/s08-credit", more: true },
  ],
  // Payments Hub
  [
    { id: "F01", label: "Payments", href: "/app/f01-settlement" },
    { id: "F02", label: "Expenses", href: "/app/f02-expense" },
    { id: "F03", label: "Statements", href: "/app/f03-statement" },
  ],
  // Factory / Production Hub
  [
    { id: "W01", label: "Recipes (BOM)", href: "/app/w01-recipe" },
    { id: "W02", label: "Work Orders", href: "/app/w02-work-order" },
    { id: "W03", label: "Issue Material", href: "/app/w03-issue", more: true },
    { id: "W04", label: "Consume", href: "/app/w04-consume", more: true },
    { id: "W05", label: "Output & Cost", href: "/app/w05-output", more: true },
    { id: "W06", label: "Scrap & Close", href: "/app/w06-close", more: true },
  ],
  // Job Work Hub
  [
    { id: "J01", label: "Outward", href: "/app/j01-outward" },
    { id: "J02", label: "Inward", href: "/app/j02-inward" },
    { id: "J03", label: "Settlement", href: "/app/j03-settlement" },
  ],
  // Tools & Assets Hub
  [
    { id: "T01", label: "Assets", href: "/app/t01-assets" },
    { id: "T02", label: "Issue Tool", href: "/app/t02-checkout" },
    { id: "T03", label: "Return", href: "/app/t03-checkin" },
    { id: "T04", label: "Maintenance", href: "/app/t04-service" },
  ],
  // Reports Hub
  [
    { id: "R01", label: "Overview", href: "/app/r01-reports" },
    { id: "R02", label: "Stock Value", href: "/app/r02-value" },
    { id: "R04", label: "Margins", href: "/app/r04-margin" },
    { id: "R03", label: "Ageing & Demand", href: "/app/r03-demand", more: true },
    { id: "R05", label: "Factory", href: "/app/r05-factory", more: true },
    { id: "R06", label: "Exceptions", href: "/app/r06-exceptions", more: true },
  ],
  // Settings Hub
  [
    { id: "C03", label: "Company & Tax", href: "/app/c03-tax" },
    { id: "C04", label: "Templates", href: "/app/c04-templates" },
    { id: "C05", label: "Stock Rules", href: "/app/c05-preferences" },
    { id: "C06", label: "Security", href: "/app/c06-security" },
    { id: "C01", label: "Alerts", href: "/app/c01-alerts", more: true },
    { id: "C02", label: "Automation", href: "/app/c02-rules", more: true },
    { id: "C07", label: "Billing", href: "/app/c07-checkout", more: true },
    { id: "C08", label: "Data & Audit", href: "/app/c08-audit", more: true },
    { id: "C09", label: "Help", href: "/app/c09-help", more: true },
  ],
  // Import & Opening Hub
  [
    { id: "M11", label: "Import Excel", href: "/app/m11-import" },
    { id: "M12", label: "Opening Stock", href: "/app/m12-opening" },
  ],
];

export function PageHeader({
  screenId,
  title,
  subtitle,
  actions,
}: {
  screenId: string;
  title: string;
  subtitle?: string;
  offlineMode?: "Online" | "Cached" | "Queue" | "Evidence" | "Mixed" | "Local";
  actions?: React.ReactNode;
}) {
  const [moreOpen, setMoreOpen] = React.useState(false);
  const hub = WORKSPACE_HUBS.find((group) => group.some((tab) => tab.id === screenId));
  const primaryTabs = hub ? hub.filter((t) => !t.more || t.id === screenId) : [];
  const moreTabs = hub ? hub.filter((t) => t.more && t.id !== screenId) : [];

  return (
    <div className="mb-4 space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-[#141517]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 max-w-3xl text-[13px] text-[#5A5F66]">
              {subtitle}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 no-print">{actions}</div>
        ) : null}
      </div>
      {hub && (
        <nav
          aria-label="Section navigation"
          className="relative flex flex-wrap items-center gap-0.5 border-b border-[#E2E2DD] no-print"
        >
          {primaryTabs.map((tab) => {
            const active = tab.id === screenId;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex h-9 shrink-0 items-center px-3 text-[13px] whitespace-nowrap transition-colors ${
                  active
                    ? "font-semibold text-[#141517] after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#0F4C81]"
                    : "font-medium text-[#5A5F66] hover:text-[#141517]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
          {moreTabs.length > 0 && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex h-9 shrink-0 items-center gap-1 px-3 text-[13px] font-medium text-[#5A5F66] hover:text-[#141517] cursor-pointer"
              >
                More ▾
              </button>
              {moreOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMoreOpen(false)}
                  />
                  <div className="animate-ds-pop absolute left-0 top-9 z-40 min-w-[176px] rounded-[6px] border border-[#C9C9C2] bg-white py-1 shadow-[var(--shadow-popover)]">
                    {moreTabs.map((tab) => (
                      <Link
                        key={tab.id}
                        href={tab.href}
                        onClick={() => setMoreOpen(false)}
                        className="flex h-8 items-center px-3 text-[13px] font-medium text-[#22252A] hover:bg-[#F6F6F4] hover:text-[#0F4C81]"
                      >
                        {tab.label}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </nav>
      )}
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
    <div className="flex flex-col items-center justify-center rounded-[6px] border border-dashed border-[#C9C9C2] bg-[#FFFFFF] px-6 py-12 text-center">
      <IconBadge tone="slate" size="lg" className="mb-4">
        <Inbox className="h-6 w-6" strokeWidth={1.75} />
      </IconBadge>
      <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[#141517]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[14px] font-medium leading-relaxed text-[#5A5F66]">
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
      className="flex flex-col items-start justify-between gap-4 rounded-[6px] border border-[#F0C9C6] bg-[#FDF2F1] p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <IconBadge tone="red" size="md">
          <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
        </IconBadge>
        <div>
          <p className="text-[15px] font-bold text-[#911C13]">{title}</p>
          <p className="mt-0.5 text-[14px] font-medium text-[#22252A]">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[5px] border border-[#F0C9C6] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#B42318] hover:bg-[#FDF2F1] hover:text-[#911C13] cursor-pointer"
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
    <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-11 animate-pulse rounded-[5px] bg-[#EFEFEC]"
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
      ? "text-[#0F4C81]"
      : tone === "warning"
        ? "text-[#9A5B00]"
        : tone === "danger"
          ? "text-[#B42318]"
          : tone === "primary"
            ? "text-[#141517]"
            : "text-[#141517]";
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
      className={`group flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 ${
        href ? "ds-card-interactive" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-bold leading-snug text-[#5A5F66]">{label}</p>
        {icon ? <IconBadge tone={badgeTone} size="sm">{icon}</IconBadge> : null}
      </div>
      <div className="mt-3 min-w-0">
        <p className={`break-words text-[clamp(1.375rem,0.9vw+1rem,1.9rem)] font-extrabold leading-tight tracking-[-0.04em] tabular-nums ${valueClass}`}>
          {value}
        </p>
        {hint ? <p className="mt-1.5 text-[13px] font-medium text-[#5A5F66]">{hint}</p> : null}
      </div>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block h-full focus-visible:rounded-[6px]">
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
      className="animate-ds-fade fixed inset-0 z-[85] flex items-center justify-center bg-[#141517]/45 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="animate-ds-pop w-full max-w-md rounded-[8px] border border-[#E2E2DD] bg-[#FFFFFF] p-6 shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-[20px] font-bold tracking-[-0.03em] text-[#141517]">{title}</h2>
        <p className="mt-2 text-[15px] font-medium leading-relaxed text-[#5A5F66]">
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[44px] rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[44px] rounded-[5px] px-5 text-[14px] font-semibold text-white disabled:opacity-50 cursor-pointer ${
              danger
                ? "bg-[#B42318] hover:bg-[#911C13]"
                : "bg-[#0F4C81] hover:bg-[#0B3A63]"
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
  const sign = n < 0 ? "-" : "";
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "decimal",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n));
  return `${sign}₹${formatted}`;
}

export function formatQtyDisplay(value: string | number | null | undefined, places = 2): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0";
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: places,
  }).format(n);
}
