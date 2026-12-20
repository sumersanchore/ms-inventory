import * as React from "react";
import { cn } from "@/lib/utils";

export interface NavLinkItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
}

export interface AppShellProps {
  brandTitle: string;
  brandSubtitle?: string;
  navItems: readonly NavLinkItem[];
  mobileItems?: readonly NavLinkItem[];
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Reusable floating white sidebar + rounded main content panel shell.
 */
export function AppShell({
  brandTitle,
  brandSubtitle,
  navItems,
  mobileItems,
  headerRight,
  children,
}: AppShellProps): React.JSX.Element {
  const bottomNav = mobileItems ?? navItems.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F1F5F9] p-0 text-[#1E293B] md:flex md:h-dvh md:gap-5 md:overflow-hidden md:p-5 print:h-auto print:overflow-visible print:p-0">
      <aside className="hidden w-[256px] shrink-0 flex-col rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-sidebar)] md:flex md:h-full md:min-h-0">
        <div className="flex h-[72px] shrink-0 flex-col justify-center border-b border-[#E2E8F0] px-5">
          <span className="text-[16px] font-extrabold tracking-[-0.04em] text-[#0F172A]">
            {brandTitle}
          </span>
          {brandSubtitle ? (
            <span className="truncate text-[12px] font-medium text-[#64748B]">{brandSubtitle}</span>
          ) : null}
        </div>
        <nav aria-label="Primary navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 text-[14px] font-semibold transition-colors",
                item.active
                  ? "bg-[#EFF6FF] text-[#0057A8]"
                  : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]",
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[#F8FAFC] pb-20 md:h-full md:min-h-0 md:overflow-hidden md:rounded-[28px] md:border md:border-[#E2E8F0] md:pb-0 md:shadow-[var(--shadow-panel)] print:h-auto print:overflow-visible">
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <span className="text-[16px] font-extrabold tracking-[-0.04em] text-[#0F172A]">
              {brandTitle}
            </span>
          </div>
          <div className="hidden text-[14px] font-semibold text-[#64748B] md:block">
            {brandSubtitle ?? "Operational Workspace"}
          </div>
          <div className="flex items-center gap-2">{headerRight}</div>
        </header>

        <main className="min-h-0 flex-1 p-5 md:overflow-y-auto md:overscroll-contain md:p-6 lg:p-8 print:overflow-visible">
          {children}
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#E2E8F0] bg-[#FFFFFF] px-2 py-1 md:hidden"
      >
        {bottomNav.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[12px] py-1.5 text-[11px] font-bold",
              item.active ? "bg-[#EFF6FF] text-[#0057A8]" : "text-[#64748B]",
            )}
          >
            {item.icon}
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
