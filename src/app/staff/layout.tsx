import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F1F5F9] p-4 text-[#1E293B] md:p-5">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[28px] border border-[#E2E8F0] bg-[#F8FAFC] shadow-[var(--shadow-panel)]">
        <header className="bg-[#023969] text-white">
          <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 px-5 py-3 md:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#D32F2F] text-white">
                <ShieldAlert className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/staff"
                  className="text-[16px] font-extrabold tracking-[-0.04em] text-white"
                >
                  MS Inventory · Super Admin Console
                </Link>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-100">
                  Online Only · MFA Isolated
                </span>
              </div>
            </div>
            <nav
              aria-label="Super admin navigation"
              className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-sky-100"
            >
              {[
                { label: "Companies", href: "/staff/o01-companies" },
                { label: "Billing Ops", href: "/staff/o02-billing" },
                { label: "Offers", href: "/staff/o03-coupons" },
                { label: "Support", href: "/staff/o04-support" },
                { label: "Health", href: "/staff/o05-operations" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex min-h-[40px] items-center rounded-[10px] px-3 hover:bg-white/10 hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="p-5 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
