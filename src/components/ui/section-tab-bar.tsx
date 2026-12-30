"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface SectionTab {
  label: string;
  href: string;
}

/**
 * Unified horizontal underline tab bar linking sibling workflow screens
 * while keeping every original route directly accessible.
 */
export function SectionTabBar({ tabs, ariaLabel }: { tabs: SectionTab[]; ariaLabel: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={ariaLabel}
      className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E2DD] bg-transparent -mt-1 mb-4 no-print"
    >
      {tabs.map((t) => {
        const active = pathname === t.href || pathname.startsWith(`${t.href}/`);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-[12.5px] font-semibold transition-colors ${
              active
                ? "border-[#0F4C81] text-[#0F4C81]"
                : "border-transparent text-[#5A5F66] hover:border-[#C9C9C2] hover:text-[#141517]"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export const WORK_ORDER_TABS: SectionTab[] = [
  { label: "Work Orders", href: "/app/w02-work-order" },
  { label: "Issue Material", href: "/app/w03-issue" },
  { label: "Consume", href: "/app/w04-consume" },
  { label: "Output & Scrap", href: "/app/w05-output" },
  { label: "Close & Cost", href: "/app/w06-close" },
];

export const REPORT_TABS: SectionTab[] = [
  { label: "Summary", href: "/app/r01-reports" },
  { label: "Stock Value", href: "/app/r02-value" },
  { label: "Demand", href: "/app/r03-demand" },
  { label: "Margin", href: "/app/r04-margin" },
  { label: "Factory", href: "/app/r05-factory" },
  { label: "Exceptions", href: "/app/r06-exceptions" },
];

export const SALES_FULFILLMENT_TABS: SectionTab[] = [
  { label: "Sales Orders", href: "/app/s02-order" },
  { label: "Shortages", href: "/app/s03-shortage" },
  { label: "Pack & Ready", href: "/app/s04-pack" },
];
