"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

/**
 * Flat, hairline-bordered industrial panel (no drop shadows, no puffy bubbles).
 */
export function BentoCard({
  variant = "light",
  eyebrow,
  title,
  subtitle,
  action,
  className = "",
  children,
}: {
  variant?: "light" | "charcoal" | "soft";
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const surface =
    variant === "charcoal"
      ? "bg-[#FAFAF8] border-[#E2E2DD] text-[#141517]"
      : variant === "soft"
        ? "bg-[#FAFAF8] border-[#E2E2DD] text-[#141517]"
        : "bg-white border-[#E2E2DD] text-[#141517]";

  return (
    <section
      className={`flex min-w-0 flex-col rounded-[6px] border p-4 sm:p-5 ${surface} ${className}`}
    >
      {(eyebrow || title || subtitle || action) && (
        <div className="mb-3.5 flex items-baseline justify-between gap-3 border-b border-[#EFEFEC] pb-2.5">
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-semibold text-[#141517]">
              {title ?? eyebrow}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12px] text-[#5A5F66]">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Clean, understated horizontal proportion indicator (replaces bulky gauge rings).
 */
export function HealthRing({
  percent,
  label,
  hint,
  tone = "emerald",
}: {
  percent: number;
  label: string;
  hint?: string;
  tone?: "emerald" | "copper" | "red" | "slate";
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const barColor =
    tone === "copper"
      ? "#9A5B00"
      : tone === "red"
        ? "#B42318"
        : tone === "slate"
          ? "#0F4C81"
          : "#145A32";

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-[#22252A]">{label}</span>
        <span className="text-[18px] font-bold tracking-tight text-[#141517] tabular-nums">
          {clamped}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[#EFEFEC]">
        <div
          className="h-full transition-[width] duration-300"
          style={{ width: `${clamped}%`, backgroundColor: barColor }}
        />
      </div>
      {hint && <p className="text-[12px] text-[#5A5F66]">{hint}</p>}
    </div>
  );
}

export interface MeterSegment {
  label: string;
  value: number;
  displayValue: string;
  color: string;
}

/**
 * Precision stacked hairline bar with compact tabular legend rows.
 */
export function SegmentedMeter({
  segments,
  emptyLabel = "No stock recorded yet.",
}: {
  segments: MeterSegment[];
  emptyLabel?: string;
}) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  if (total <= 0) {
    return (
      <p className="py-4 text-[13px] text-[#5A5F66]">{emptyLabel}</p>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex h-2.5 w-full overflow-hidden rounded-[2px] bg-[#EFEFEC]">
        {segments
          .filter((s) => s.value > 0)
          .map((s) => {
            const pct = Math.max(1.5, (s.value / total) * 100);
            return (
              <div
                key={s.label}
                style={{ width: `${pct}%`, backgroundColor: s.color }}
                title={`${s.label}: ${s.displayValue}`}
                className="h-full border-r border-white last:border-r-0"
              />
            );
          })}
      </div>
      <div className="divide-y divide-[#EFEFEC]">
        {segments.map((s) => {
          const pct = Math.round((Math.max(0, s.value) / total) * 100);
          return (
            <div
              key={s.label}
              className="flex items-center justify-between gap-3 py-1.5 text-[12.5px]"
            >
              <span className="flex min-w-0 items-center gap-2 text-[#22252A]">
                <span
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: s.color }}
                />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="shrink-0 font-semibold text-[#141517] tabular-nums">
                {s.displayValue}
                <span className="ml-2 font-normal text-[#5A5F66]">{pct}%</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Compact hairline-separated action row for the owner attention list.
 */
export function ActionQueueTile({
  label,
  hint,
  count,
  href,
  tone = "neutral",
}: {
  label: string;
  hint: string;
  count: number;
  href: string;
  tone?: "neutral" | "copper" | "red" | "emerald";
}) {
  const numCls =
    count === 0
      ? "text-[#8A9099]"
      : tone === "red"
        ? "text-[#B42318]"
        : tone === "copper"
          ? "text-[#9A5B00]"
          : "text-[#0F4C81]";

  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-3 py-2.5 text-[13px] transition-colors hover:bg-[#FAFAF8] -mx-2 px-2 rounded-[4px]"
    >
      <div className="min-w-0">
        <p className="truncate font-medium text-[#141517] group-hover:text-[#0F4C81]">
          {label}
        </p>
        <p className="truncate text-[11.5px] text-[#5A5F66]">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`font-bold tabular-nums ${numCls}`}>{count}</span>
        <ChevronRight className="h-3.5 w-3.5 text-[#A0A5AD] group-hover:text-[#0F4C81]" />
      </div>
    </Link>
  );
}

/**
 * Minimal spark-bar strip (matte, flat).
 */
export function SparkBars({
  values,
  color = "#0F4C81",
  height = 28,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-[2px]" style={{ height }} aria-hidden="true">
      {values.map((v, i) => {
        const h = Math.max(10, Math.round((Math.max(0, v) / max) * 100));
        return (
          <span
            key={i}
            className="flex-1 rounded-[1px]"
            style={{ height: `${h}%`, backgroundColor: color }}
          />
        );
      })}
    </div>
  );
}
