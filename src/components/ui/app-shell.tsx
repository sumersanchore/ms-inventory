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
 * Responsive application shell honoring AGENTS.md layout rules:
 * 224px sidebar (#14263D), 60px header, 24px desktop gutters,
 * collapsed nav at tablet widths, and 44px bottom nav targets below 768px.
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
    <div className="min-h-screen bg-[#F5F7FA] text-[#172B40] md:grid md:grid-cols-[224px_1fr]">
      <aside className="hidden bg-[#14263D] text-[#F5F7FA] md:flex md:flex-col">
        <div className="flex h-[60px] flex-col justify-center border-b border-white/10 px-4">
          <span className="text-sm font-semibold tracking-tight">{brandTitle}</span>
          {brandSubtitle ? (
            <span className="text-[11px] text-white/70">{brandSubtitle}</span>
          ) : null}
        </div>
        <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[40px] items-center gap-2.5 rounded-[6px] px-3 text-sm font-medium transition-colors",
                item.active
                  ? "bg-[#0859B6] text-white"
                  : "text-white/85 hover:bg-[#1D3554] hover:text-white",
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 md:pb-0">
        <header className="flex h-[60px] items-center justify-between border-b border-[#D5DDE6] bg-[#FFFFFF] px-4 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <span className="text-sm font-semibold text-[#172B40]">{brandTitle}</span>
          </div>
          <div className="hidden text-xs font-medium text-[#4B6178] md:block">
            {brandSubtitle ?? "Operational Workspace"}
          </div>
          <div className="flex items-center gap-2">{headerRight}</div>
        </header>

        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#D5DDE6] bg-[#FFFFFF] md:hidden"
      >
        {bottomNav.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-h-[44px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium",
              item.active ? "text-[#0859B6]" : "text-[#4B6178]",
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
