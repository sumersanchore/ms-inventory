"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingCart,
  ReceiptText,
  Factory,
  Handshake,
  Wrench,
  Wallet,
  BarChart3,
  Settings,
  Search,
  Plus,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  Wifi,
  WifiOff,
  ChevronDown,
  ChevronRight,
  LogOut,
  ShieldCheck,
  QrCode,
  MoreHorizontal,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import { SyncCentreDrawer, useOfflineSyncState } from "./sync-centre";

export interface NavItem {
  label: string;
  href: string;
  id?: string;
}

export interface NavGroup {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    key: "items",
    label: "Items",
    icon: Package,
    items: [
      { label: "All Items", href: "/app/m01-item", id: "M01" },
      { label: "Rates & Pricing", href: "/app/m02-rates", id: "M02" },
      { label: "Groups & Variants", href: "/app/m03-variants", id: "M03" },
      { label: "Categories & Brands", href: "/app/m04-taxonomy", id: "M04" },
      { label: "Specifications", href: "/app/m05-attributes", id: "M05" },
      { label: "Units & Conversion", href: "/app/m06-units", id: "M06" },
      { label: "Price Lists", href: "/app/m09-prices", id: "M09" },
    ],
  },
  {
    key: "inventory",
    label: "Inventory",
    icon: Boxes,
    items: [
      { label: "Current Stock", href: "/app/i01-balances", id: "I01" },
      { label: "Stock Ledger", href: "/app/i02-history", id: "I02" },
      { label: "Other Receipt", href: "/app/i03-receipt", id: "I03" },
      { label: "Issue & Return", href: "/app/i04-issue", id: "I04" },
      { label: "Transfers", href: "/app/i05-transfer", id: "I05" },
      { label: "Adjustments", href: "/app/i06-adjust", id: "I06" },
      { label: "Physical Count", href: "/app/i07-count", id: "I07" },
      { label: "Lot & Serial Trace", href: "/app/i08-trace", id: "I08" },
      { label: "Replenishment", href: "/app/i09-reorder", id: "I09" },
      { label: "Labels & Scanner", href: "/app/i10-labels", id: "I10" },
    ],
  },
  {
    key: "purchases",
    label: "Purchases",
    icon: ShoppingCart,
    items: [
      { label: "Suppliers", href: "/app/m08-parties?role=supplier", id: "M08" },
      { label: "Purchase Orders", href: "/app/p01-order", id: "P01" },
      { label: "Goods Receipts", href: "/app/p02-receive", id: "P02" },
      { label: "Inspection", href: "/app/p03-inspect", id: "P03" },
      { label: "Purchase Bills", href: "/app/p04-bill", id: "P04" },
      { label: "Purchase Returns", href: "/app/p05-return", id: "P05" },
      { label: "Vendor Credits", href: "/app/p06-credit", id: "P06" },
    ],
  },
  {
    key: "sales",
    label: "Sales",
    icon: ReceiptText,
    items: [
      { label: "Customers", href: "/app/m08-parties?role=customer", id: "M08" },
      { label: "Quotations", href: "/app/s01-quote", id: "S01" },
      { label: "Sales Orders", href: "/app/s02-order", id: "S02" },
      { label: "Backorders & Direct", href: "/app/s03-shortage", id: "S03" },
      { label: "Pick & Pack", href: "/app/s04-pack", id: "S04" },
      { label: "Dispatch & Challan", href: "/app/s05-dispatch", id: "S05" },
      { label: "Invoices", href: "/app/s06-invoice", id: "S06" },
      { label: "Sales Returns", href: "/app/s07-return", id: "S07" },
      { label: "Credit Notes", href: "/app/s08-credit", id: "S08" },
    ],
  },
  {
    key: "production",
    label: "Production",
    icon: Factory,
    items: [
      { label: "Bill of Materials", href: "/app/w01-recipe", id: "W01" },
      { label: "Work Orders", href: "/app/w02-work-order", id: "W02" },
      { label: "Material Issue", href: "/app/w03-issue", id: "W03" },
      { label: "Consumption", href: "/app/w04-consume", id: "W04" },
      { label: "Output & Costing", href: "/app/w05-output", id: "W05" },
      { label: "Scrap & Closure", href: "/app/w06-close", id: "W06" },
    ],
  },
  {
    key: "job_work",
    label: "Job Work",
    icon: Handshake,
    items: [
      { label: "Outward Challan", href: "/app/j01-outward", id: "J01" },
      { label: "Inward Receipt", href: "/app/j02-inward", id: "J02" },
      { label: "Pending & Settlement", href: "/app/j03-settlement", id: "J03" },
    ],
  },
  {
    key: "tools",
    label: "Tools",
    icon: Wrench,
    items: [
      { label: "Asset Register", href: "/app/t01-assets", id: "T01" },
      { label: "Tool Issue", href: "/app/t02-checkout", id: "T02" },
      { label: "Return & Damage", href: "/app/t03-checkin", id: "T03" },
      { label: "Maintenance", href: "/app/t04-service", id: "T04" },
    ],
  },
  {
    key: "finance",
    label: "Finance",
    icon: Wallet,
    items: [
      { label: "Payments & Refunds", href: "/app/f01-settlement", id: "F01" },
      { label: "Expenses", href: "/app/f02-expense", id: "F02" },
      { label: "Party Statements", href: "/app/f03-statement", id: "F03" },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    icon: BarChart3,
    items: [
      { label: "Report Centre", href: "/app/r01-reports", id: "R01" },
      { label: "Stock & Valuation", href: "/app/r02-value", id: "R02" },
      { label: "Ageing & Demand", href: "/app/r03-demand", id: "R03" },
      { label: "Trade & Margin", href: "/app/r04-margin", id: "R04" },
      { label: "Factory & Custody", href: "/app/r05-factory", id: "R05" },
      { label: "Trace & Exceptions", href: "/app/r06-exceptions", id: "R06" },
    ],
  },
  {
    key: "more",
    label: "More",
    icon: Settings,
    items: [
      { label: "Warehouses & Bins", href: "/app/m07-locations", id: "M07" },
      { label: "Employees", href: "/app/m10-people", id: "M10" },
      { label: "Import Wizard", href: "/app/m11-import", id: "M11" },
      { label: "Opening Balances", href: "/app/m12-opening", id: "M12" },
      { label: "Setup Checklist", href: "/app/a04-checklist", id: "A04" },
      { label: "Quick Entry", href: "/app/a06-quick", id: "A06" },
      { label: "Notifications", href: "/app/c01-alerts", id: "C01" },
      { label: "Automation", href: "/app/c02-rules", id: "C02" },
      { label: "Company & Tax", href: "/app/c03-tax", id: "C03" },
      { label: "Document Settings", href: "/app/c04-templates", id: "C04" },
      { label: "Inventory Prefs", href: "/app/c05-preferences", id: "C05" },
      { label: "Account Security", href: "/app/c06-security", id: "C06" },
      { label: "Subscription", href: "/app/c07-checkout", id: "C07" },
      { label: "Data & Audit", href: "/app/c08-audit", id: "C08" },
      { label: "Help & Support", href: "/app/c09-help", id: "C09" },
    ],
  },
];

export interface AppShellContext {
  displayName: string;
  email: string;
  companyName: string | null;
  warehouses: { id: string; code: string; name: string }[];
  enabledModules: string[];
}

export function AppShell({
  user,
  children,
}: {
  user: AppShellContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    { type: string; id: string; title: string; subtitle: string; href: string }[]
  >([]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    items: true,
    inventory: true,
    purchases: false,
    sales: false,
  });
  const [selectedWarehouse, setSelectedWarehouse] = useState(user.warehouses[0]?.id ?? "");
  const [profileOpen, setProfileOpen] = useState(false);

  const { online } = useOfflineSyncState();

  // Auto-expand active group
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const g of NAV_GROUPS) {
        if (g.items.some((i) => pathname.startsWith(i.href.split("?")[0] ?? ""))) {
          setOpenGroups((prev) => ({ ...prev, [g.key]: true }));
        }
      }
      setMobileMenuOpen(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  // Global search debounced lookup
  useEffect(() => {
    if (!searchOpen) return;
    const t = setTimeout(async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        return;
      }
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) {
          const data = (await res.json()) as {
            results?: { type: string; id: string; title: string; subtitle: string; href: string }[];
          };
          setSearchResults(data.results ?? []);
        }
      } catch {
        setSearchResults([]);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [searchOpen, searchQuery]);

  // Keyboard shortcut Cmd/Ctrl+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setQuickOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleLogout() {
    await fetch("/api/v1/auth/session", { method: "DELETE" });
    router.push("/auth/a02-access");
    router.refresh();
  }

  const visibleGroups = NAV_GROUPS.filter((g) => {
    if (["production", "job_work", "tools"].includes(g.key)) {
      return user.enabledModules.length === 0 || user.enabledModules.includes(g.key);
    }
    return true;
  });

  const activeRouteLabel = (() => {
    if (pathname === "/app/a05-overview" || pathname === "/app") return "Dashboard";
    for (const g of NAV_GROUPS) {
      const hit = g.items.find((i) => pathname.startsWith(i.href.split("?")[0] ?? ""));
      if (hit) return `${g.label} / ${hit.label}`;
    }
    if (pathname.startsWith("/app/a03-setup")) return "Business Setup";
    return "Workspace";
  })();

  const renderSidebarNav = (mobile = false) => (
    <div className="flex h-full flex-col bg-[#14263D] text-slate-200">
      <div className="flex h-[60px] items-center justify-between border-b border-white/10 px-4">
        <Link href="/app/a05-overview" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#0859B6] text-[13px] font-bold text-white">
            MS
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <div className="truncate text-[14px] font-semibold text-white leading-tight">
                MS Inventory
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {user.companyName ?? "Setup pending"}
              </div>
            </div>
          )}
        </Link>
        {mobile && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="rounded p-1.5 text-slate-300 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        <Link
          href="/app/a05-overview"
          className={`flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-[13px] font-medium transition-colors ${
            pathname === "/app/a05-overview" || pathname === "/app"
              ? "bg-[#21476F] text-white"
              : "text-slate-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          <LayoutDashboard className="h-4 w-4 shrink-0" />
          {(!collapsed || mobile) && <span>Dashboard</span>}
        </Link>

        {visibleGroups.map((group) => {
          const Icon = group.icon;
          const isOpen = !!openGroups[group.key];
          const groupActive = group.items.some((i) =>
            pathname.startsWith(i.href.split("?")[0] ?? ""),
          );
          return (
            <div key={group.key}>
              <button
                type="button"
                onClick={() => {
                  if (collapsed && !mobile) {
                    setCollapsed(false);
                    setOpenGroups((prev) => ({ ...prev, [group.key]: true }));
                  } else {
                    setOpenGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }));
                  }
                }}
                className={`flex w-full items-center justify-between rounded-[6px] px-3 py-2 text-[13px] font-medium transition-colors ${
                  groupActive && (collapsed && !mobile)
                    ? "bg-[#21476F] text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || mobile) && <span>{group.label}</span>}
                </span>
                {(!collapsed || mobile) &&
                  (isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ))}
              </button>
              {(!collapsed || mobile) && isOpen && (
                <div className="mt-0.5 ml-3 border-l border-white/15 pl-2.5 space-y-0.5">
                  {group.items.map((item) => {
                    const base = item.href.split("?")[0] ?? item.href;
                    const active = pathname === base;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center justify-between rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors ${
                          active
                            ? "bg-[#21476F] font-medium text-white"
                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.id && (
                          <span className="ml-2 font-mono text-[10px] text-slate-400">
                            {item.id}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 text-[11px] text-slate-400">
        {(!collapsed || mobile) ? (
          <div className="flex items-center justify-between">
            <span>Single-owner tenant</span>
            <Link href="/app/c09-help" className="text-slate-300 hover:text-white">
              Help
            </Link>
          </div>
        ) : (
          <div className="flex justify-center">
            <ShieldCheck className="h-4 w-4 text-slate-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] text-[#172B40]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-all duration-150 ${
          collapsed ? "w-[64px]" : "w-[224px]"
        } fixed inset-y-0 left-0 z-30`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden bg-[#14263D]/50"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="h-full w-[264px]" onClick={(e) => e.stopPropagation()}>
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-150 ${
          collapsed ? "md:pl-[64px]" : "md:pl-[224px]"
        }`}
      >
        {/* Top Navbar (60px) */}
        <header className="sticky top-0 z-20 flex h-[60px] items-center justify-between gap-2 border-b border-[#E1E7EF] bg-white px-3 md:px-6 no-print">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="Toggle sidebar"
              className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#526579] hover:bg-slate-100"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-[6px] text-[#172B40] hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-[13px] font-medium text-[#526579] hidden sm:inline">
              {activeRouteLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 items-center gap-2 rounded-[6px] border border-[#E1E7EF] bg-[#F5F7FA] px-3 text-[13px] text-[#526579] hover:border-[#0859B6]/50"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Search SKU, doc, party...</span>
              <kbd className="hidden xl:inline rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-[#E1E7EF]">
                Ctrl K
              </kbd>
            </button>

            {/* Warehouse Selector */}
            {user.warehouses.length > 0 && (
              <select
                aria-label="Active warehouse"
                value={selectedWarehouse}
                onChange={(e) => {
                  setSelectedWarehouse(e.target.value);
                  window.localStorage.setItem("ms_inv_warehouse_id", e.target.value);
                }}
                className="hidden lg:block h-9 rounded-[6px] border border-[#E1E7EF] bg-white px-2.5 text-[13px] text-[#172B40]"
              >
                {user.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            )}

            {/* Quick Create Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickOpen((v) => !v)}
                className="inline-flex h-9 items-center gap-1 rounded-[6px] bg-[#0859B6] px-3 text-[13px] font-medium text-white hover:bg-[#064B9A]"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Quick</span>
              </button>
              {quickOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-52 rounded-[6px] border border-[#E1E7EF] bg-white py-1 shadow-lg z-40"
                  onMouseLeave={() => setQuickOpen(false)}
                >
                  {[
                    { label: "Quick Entry (A06)", href: "/app/a06-quick" },
                    { label: "Receive Purchase (P02)", href: "/app/p02-receive" },
                    { label: "Sell Now / Invoice (S06)", href: "/app/s06-invoice" },
                    { label: "Other Receipt (I03)", href: "/app/i03-receipt" },
                    { label: "Issue Material (I04)", href: "/app/i04-issue" },
                    { label: "New Item (M01)", href: "/app/m01-item" },
                  ].map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      onClick={() => setQuickOpen(false)}
                      className="block px-3.5 py-2 text-[13px] text-[#172B40] hover:bg-[#F5F7FA]"
                    >
                      {q.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Online/Offline & Sync Centre */}
            <button
              type="button"
              onClick={() => setSyncOpen(true)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-medium ${
                !online
                  ? "border-[#A15C05]/30 bg-[#FFF5E5] text-[#A15C05]"
                  : "border-[#11664D]/25 bg-[#E8F5F0] text-[#11664D]"
              }`}
              aria-label="Open Sync Centre"
            >
              {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{online ? "Online" : "Offline"}</span>
            </button>

            <Link
              href="/app/c01-alerts"
              aria-label="Notifications"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#526579] hover:bg-slate-100"
            >
              <Bell className="h-4 w-4" />
            </Link>

            {/* User Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex h-9 items-center gap-2 rounded-[6px] border border-[#E1E7EF] bg-white px-2.5 text-[13px] font-medium text-[#172B40] hover:bg-slate-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#14263D] text-[11px] font-semibold text-white">
                  {(user.displayName[0] ?? "O").toUpperCase()}
                </span>
                <span className="hidden xl:inline max-w-[110px] truncate">{user.displayName}</span>
              </button>
              {profileOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-56 rounded-[6px] border border-[#E1E7EF] bg-white py-1 shadow-lg z-40"
                  onMouseLeave={() => setProfileOpen(false)}
                >
                  <div className="border-b border-[#E1E7EF] px-3.5 py-2">
                    <p className="truncate text-[13px] font-medium text-[#172B40]">{user.displayName}</p>
                    <p className="truncate text-[12px] text-[#526579]">{user.email}</p>
                  </div>
                  <Link
                    href="/app/c03-tax"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3.5 py-2 text-[13px] hover:bg-[#F5F7FA]"
                  >
                    Company & Tax
                  </Link>
                  <Link
                    href="/app/c06-security"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3.5 py-2 text-[13px] hover:bg-[#F5F7FA]"
                  >
                    Account Security
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setSyncOpen(true);
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-[13px] hover:bg-[#F5F7FA]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Centre
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-2 border-t border-[#E1E7EF] px-3.5 py-2 text-left text-[13px] text-[#A12222] hover:bg-[#FDECEC]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-5 pb-24 md:px-6 md:py-6 md:pb-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation (<768px) */}
      <nav
        data-mobile-nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[60px] items-center justify-around border-t border-[#E1E7EF] bg-white md:hidden"
      >
        {[
          { label: "Home", href: "/app/a05-overview", icon: LayoutDashboard },
          { label: "Items", href: "/app/m01-item", icon: Package },
          { label: "Scan", href: "/app/i10-labels", icon: QrCode },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[44px] min-w-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? "text-[#0859B6]" : "text-[#526579]"
              }`}
            >
              <Icon className="h-5 w-5" />
              {tab.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex min-h-[44px] min-w-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#526579]"
        >
          <MoreHorizontal className="h-5 w-5" />
          More
        </button>
      </nav>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center bg-[#14263D]/40 p-4 pt-16"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Global Search"
            className="w-full max-w-xl rounded-[6px] border border-[#E1E7EF] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-[#E1E7EF] px-4 py-3">
              <Search className="h-4 w-4 text-[#526579]" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items, SKUs, barcodes, contacts, or document numbers..."
                className="w-full bg-transparent text-[14px] text-[#172B40] outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded px-1.5 py-0.5 text-[12px] text-[#526579] hover:bg-slate-100"
              >
                Esc
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {searchQuery.trim() === "" ? (
                <div className="space-y-1 p-2 text-[12px] text-[#526579]">
                  <p className="font-medium text-[#172B40]">Quick jump</p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {[
                      { label: "Stock Explorer (I01)", href: "/app/i01-balances" },
                      { label: "Stock Ledger (I02)", href: "/app/i02-history" },
                      { label: "Goods Receipt (P02)", href: "/app/p02-receive" },
                      { label: "Sales Invoice (S06)", href: "/app/s06-invoice" },
                      { label: "Quick Entry (A06)", href: "/app/a06-quick" },
                      { label: "Report Centre (R01)", href: "/app/r01-reports" },
                    ].map((s) => (
                      <Link
                        key={s.href}
                        href={s.href}
                        onClick={() => setSearchOpen(false)}
                        className="rounded-[6px] border border-[#E1E7EF] px-3 py-2 text-[13px] text-[#172B40] hover:border-[#0859B6]"
                      >
                        {s.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="p-6 text-center text-[13px] text-[#526579]">
                  No matching items, contacts, or documents found.
                </p>
              ) : (
                <ul className="divide-y divide-[#E1E7EF]">
                  {searchResults.map((r) => (
                    <li key={`${r.type}-${r.id}`}>
                      <Link
                        href={r.href}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 hover:bg-[#F5F7FA]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-[#172B40]">{r.title}</p>
                          <p className="truncate text-[12px] text-[#526579]">{r.subtitle}</p>
                        </div>
                        <span className="ml-3 shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-[#526579]">
                          {r.type}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <SyncCentreDrawer open={syncOpen} onClose={() => setSyncOpen(false)} />
    </div>
  );
}

