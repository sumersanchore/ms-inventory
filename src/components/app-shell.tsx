"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Package,
  Boxes,
  ShoppingBag,
  ShoppingCart,
  BarChart3,
  FolderOpen,
  SlidersHorizontal,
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
  QrCode,
  MoreHorizontal,
  Menu,
  X,
  RefreshCw,
  ChevronsUpDown,
  Building2,
  ShieldCheck,
  Settings,
  Factory,
  Handshake,
  Wrench,
  Database,
  ArrowRight,
  LayoutDashboard,
} from "lucide-react";
import { SyncCentreDrawer, useOfflineSyncState } from "./sync-centre";
import { useToast } from "./toast-provider";

export interface NavItem {
  label: string;
  href: string;
  matchPath?: string;
  matchQuery?: [string, string];
}

export interface NavGroup {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  items: NavItem[];
}

const TOP_HOME: NavItem = {
  label: "Home",
  href: "/app/a05-overview",
  matchPath: "/app/a05-overview",
};

const NAV_GROUPS: NavGroup[] = [
  {
    key: "items",
    label: "Items",
    icon: Package,
    items: [
      { label: "Items", href: "/app/m01-item", matchPath: "/app/m01-item" },
    ],
  },
  {
    key: "inventory",
    label: "Inventory",
    icon: Boxes,
    items: [
      {
        label: "Inventory Adjustments",
        href: "/app/i06-adjust",
        matchPath: "/app/i06-adjust",
      },
      { label: "Packages", href: "/app/s04-pack", matchPath: "/app/s04-pack" },
      {
        label: "Shipments",
        href: "/app/s05-dispatch?view=shipments",
        matchPath: "/app/s05-dispatch",
        matchQuery: ["view", "shipments"],
      },
    ],
  },
  {
    key: "sales",
    label: "Sales",
    icon: ShoppingBag,
    items: [
      {
        label: "Customers",
        href: "/app/m08-parties?role=customer",
        matchPath: "/app/m08-parties",
        matchQuery: ["role", "customer"],
      },
      { label: "Sales Orders", href: "/app/s02-order", matchPath: "/app/s02-order" },
      { label: "Invoices", href: "/app/s06-invoice", matchPath: "/app/s06-invoice" },
      {
        label: "Delivery Challans",
        href: "/app/s05-dispatch?view=challans",
        matchPath: "/app/s05-dispatch",
        matchQuery: ["view", "challans"],
      },
      {
        label: "Payments Received",
        href: "/app/f01-settlement?direction=in",
        matchPath: "/app/f01-settlement",
        matchQuery: ["direction", "in"],
      },
      { label: "Sales Returns", href: "/app/s07-return", matchPath: "/app/s07-return" },
      { label: "Credit Notes", href: "/app/s08-credit", matchPath: "/app/s08-credit" },
    ],
  },
  {
    key: "purchases",
    label: "Purchases",
    icon: ShoppingCart,
    items: [
      {
        label: "Vendors",
        href: "/app/m08-parties?role=supplier",
        matchPath: "/app/m08-parties",
        matchQuery: ["role", "supplier"],
      },
      { label: "Expenses", href: "/app/f02-expense", matchPath: "/app/f02-expense" },
      { label: "Purchase Orders", href: "/app/p01-order", matchPath: "/app/p01-order" },
      { label: "Purchase Receives", href: "/app/p02-receive", matchPath: "/app/p02-receive" },
      { label: "Bills", href: "/app/p04-bill", matchPath: "/app/p04-bill" },
      {
        label: "Payments Made",
        href: "/app/f01-settlement?direction=out",
        matchPath: "/app/f01-settlement",
        matchQuery: ["direction", "out"],
      },
      { label: "Vendor Credits", href: "/app/p06-credit", matchPath: "/app/p06-credit" },
    ],
  },
];

const BOTTOM_LINKS: {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { label: "Reports", href: "/app/r01-reports", icon: BarChart3 },
  { label: "Documents", href: "/app/c04-templates", icon: FolderOpen },
];

interface FeatureSection {
  title: string;
  moduleKey?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone: string;
  items: { label: string; href: string; id: string }[];
}

const FEATURE_SECTIONS: FeatureSection[] = [
  {
    title: "Items & Catalog",
    icon: Package,
    tone: "bg-[#EFF6FF] text-[#0057A8]",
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
    title: "Inventory Control",
    icon: Boxes,
    tone: "bg-[#ECFDF5] text-[#11664D]",
    items: [
      { label: "Current Stock", href: "/app/i01-balances", id: "I01" },
      { label: "Stock Ledger", href: "/app/i02-history", id: "I02" },
      { label: "Other Receipt", href: "/app/i03-receipt", id: "I03" },
      { label: "Issue & Return", href: "/app/i04-issue", id: "I04" },
      { label: "Transfers", href: "/app/i05-transfer", id: "I05" },
      { label: "Physical Count", href: "/app/i07-count", id: "I07" },
      { label: "Lot & Serial Trace", href: "/app/i08-trace", id: "I08" },
      { label: "Replenishment", href: "/app/i09-reorder", id: "I09" },
      { label: "Labels & Scanner", href: "/app/i10-labels", id: "I10" },
    ],
  },
  {
    title: "Trade & Statements",
    icon: Database,
    tone: "bg-[#EEF2FF] text-[#3730A3]",
    items: [
      { label: "Quotations", href: "/app/s01-quote", id: "S01" },
      { label: "Backorders & Direct", href: "/app/s03-shortage", id: "S03" },
      { label: "Inspection (GRN)", href: "/app/p03-inspect", id: "P03" },
      { label: "Purchase Returns", href: "/app/p05-return", id: "P05" },
      { label: "Party Statements", href: "/app/f03-statement", id: "F03" },
      { label: "Quick Entry", href: "/app/a06-quick", id: "A06" },
    ],
  },
  {
    title: "Production & BOM",
    moduleKey: "production",
    icon: Factory,
    tone: "bg-[#FFFBEB] text-[#92400E]",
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
    title: "Job Work",
    moduleKey: "job_work",
    icon: Handshake,
    tone: "bg-[#F1F5F9] text-[#475569]",
    items: [
      { label: "Outward Challan", href: "/app/j01-outward", id: "J01" },
      { label: "Inward Receipt", href: "/app/j02-inward", id: "J02" },
      { label: "Pending & Settlement", href: "/app/j03-settlement", id: "J03" },
    ],
  },
  {
    title: "Tools & Assets",
    moduleKey: "tools",
    icon: Wrench,
    tone: "bg-[#FEF2F2] text-[#D32F2F]",
    items: [
      { label: "Asset Register", href: "/app/t01-assets", id: "T01" },
      { label: "Tool Issue", href: "/app/t02-checkout", id: "T02" },
      { label: "Return & Damage", href: "/app/t03-checkin", id: "T03" },
      { label: "Maintenance", href: "/app/t04-service", id: "T04" },
    ],
  },
  {
    title: "Workspace & Settings",
    icon: Settings,
    tone: "bg-[#EFF6FF] text-[#0057A8]",
    items: [
      { label: "Warehouses & Bins", href: "/app/m07-locations", id: "M07" },
      { label: "Employees", href: "/app/m10-people", id: "M10" },
      { label: "Import Wizard", href: "/app/m11-import", id: "M11" },
      { label: "Opening Balances", href: "/app/m12-opening", id: "M12" },
      { label: "Setup Checklist", href: "/app/a04-checklist", id: "A04" },
      { label: "Notifications", href: "/app/c01-alerts", id: "C01" },
      { label: "Automation", href: "/app/c02-rules", id: "C02" },
      { label: "Company & Tax", href: "/app/c03-tax", id: "C03" },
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
  setupRequired?: boolean;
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
  const toast = useToast();
  const [queryString, setQueryString] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const wasTabletRef = useRef<boolean | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [sampleEnabled, setSampleEnabled] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    { type: string; id: string; title: string; subtitle: string; href: string }[]
  >([]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    items: true,
    inventory: true,
    sales: true,
    purchases: true,
  });
  const [selectedWarehouse, setSelectedWarehouse] = useState(user.warehouses[0]?.id ?? "");
  const [profileOpen, setProfileOpen] = useState(false);

  const { online } = useOfflineSyncState();

  // Sync URL query params for accurate active-link highlighting (Customers vs Vendors, etc.)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQueryString(window.location.search);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  // Auto-collapse sidebar on tablet widths (768px-1023px) so main panel stays spacious
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px) and (max-width: 1023px)");
    const sync = () => {
      const isTablet = mq.matches;
      if (isTablet && wasTabletRef.current !== true) {
        setCollapsed(true);
      } else if (!isTablet && wasTabletRef.current === true) {
        setCollapsed(false);
      }
      wasTabletRef.current = isTablet;
    };
    const timer = window.setTimeout(sync, 0);
    mq.addEventListener("change", sync);
    return () => {
      window.clearTimeout(timer);
      mq.removeEventListener("change", sync);
    };
  }, []);

  // Auto-expand active group, close popovers, and reset main scroll on navigation
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const g of NAV_GROUPS) {
        if (
          g.items.some((i) =>
            pathname.startsWith(i.matchPath ?? i.href.split("?")[0] ?? ""),
          )
        ) {
          setOpenGroups((prev) => ({ ...prev, [g.key]: true }));
        }
      }
      setMobileMenuOpen(false);
      setProfileOpen(false);
      setQuickOpen(false);
      setFeaturesOpen(false);
      mainRef.current?.scrollTo({ top: 0 });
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

  // Keyboard shortcut Cmd/Ctrl+K and Escape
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
        setMobileMenuOpen(false);
        setFeaturesOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (user.setupRequired) return;
    fetch("/api/v1/settings/sample-data")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ok?: boolean; enabled?: boolean } | null) => {
        if (j?.ok) setSampleEnabled(Boolean(j.enabled));
      })
      .catch(() => {});
  }, [user.setupRequired]);

  async function toggleSampleData() {
    if (sampleBusy) return;
    setSampleBusy(true);
    const nextAction = sampleEnabled ? "disable" : "enable";
    try {
      const res = await fetch("/api/v1/settings/sample-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction }),
      });
      const json = (await res.json()) as { ok?: boolean; enabled?: boolean; count?: number; message?: string };
      if (!res.ok || !json.ok) {
        toast.error("Sample data failed", json.message);
        return;
      }
      setSampleEnabled(Boolean(json.enabled));
      toast.success(
        json.enabled ? "Sample data enabled" : "Sample data removed",
        json.enabled ? `${json.count ?? 100} sample items loaded.` : "Sample items and contacts cleared.",
      );
      router.refresh();
    } catch {
      toast.error("Network error updating sample data.");
    } finally {
      setSampleBusy(false);
    }
  }

  async function handleLogout() {
    (await import("@/offline/manager")).lockVault();
    localStorage.setItem("ms-owner-lock", String(Date.now()));
    await fetch("/api/v1/auth/session", { method: "DELETE" });
    router.push("/auth/a02-access");
    router.refresh();
  }

  const params = new URLSearchParams(queryString);
  const isItemActive = (item: NavItem) => {
    const base = item.matchPath ?? item.href.split("?")[0] ?? item.href;
    if (pathname !== base) return false;
    if (item.matchQuery) {
      const [k, v] = item.matchQuery;
      const actual = params.get(k);
      if (actual) return actual === v;
      // Default active item when visiting bare path without query string
      if (k === "view" && v === "challans") return true;
      if (k === "role" && v === "customer") return true;
      if (k === "direction" && v === "out") return true;
      return false;
    }
    return true;
  };

  const isHome = pathname === "/app/a05-overview" || pathname === "/app";

  const isSetupRoute = pathname.startsWith("/app/a03-setup");
  const setupBlocked = Boolean(user.setupRequired) && !isSetupRoute;

  // Keep owners on Business Setup (A03) until company exists to avoid 403 API spam
  useEffect(() => {
    if (setupBlocked) {
      router.replace("/app/a03-setup");
    }
  }, [setupBlocked, router]);

  const breadcrumbs = (() => {
    if (isHome) return [{ label: "Home", href: "/app/a05-overview" }];
    if (isSetupRoute) {
      return [{ label: "Business Setup", href: "/app/a03-setup" }];
    }
    for (const g of NAV_GROUPS) {
      const hit = g.items.find((i) => isItemActive(i));
      if (hit) {
        if (g.label === hit.label) {
          return [{ label: hit.label, href: hit.href }];
        }
        return [
          { label: g.label, href: g.items[0]?.href ?? "/app/a05-overview" },
          { label: hit.label, href: hit.href },
        ];
      }
    }
    const bottomHit = BOTTOM_LINKS.find((l) => pathname.startsWith(l.href));
    if (bottomHit) return [{ label: bottomHit.label, href: bottomHit.href }];
    for (const sec of FEATURE_SECTIONS) {
      const hit = sec.items.find((i) => pathname.startsWith(i.href));
      if (hit) {
        return [
          { label: sec.title, href: hit.href },
          { label: hit.label, href: hit.href },
        ];
      }
    }
    return [{ label: "Workspace", href: "/app/a05-overview" }];
  })();

  const visibleFeatureSections = FEATURE_SECTIONS.filter((sec) => {
    if (!sec.moduleKey) return true;
    return user.enabledModules.length === 0 || user.enabledModules.includes(sec.moduleKey);
  });

  const initials =
    user.displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "MS";

  const renderSidebarNav = (mobile = false) => {
    const compact = !mobile && collapsed;
    return (
      <div className="flex h-full min-h-0 flex-col bg-[#FFFFFF] text-[#1E293B] md:rounded-[24px]">
        {/* Brand Header */}
        <div
          className={`flex h-[72px] shrink-0 items-center border-b border-[#E2E8F0] ${
            compact ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/app/a05-overview"
            className="flex min-w-0 items-center gap-3 focus-visible:rounded-[12px]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#0057A8] text-[14px] font-extrabold tracking-[-0.04em] text-white shadow-[0_4px_12px_-4px_rgba(0,87,168,0.45)]">
              MS
            </div>
            {!compact && (
              <div className="min-w-0">
                <div className="truncate text-[16px] font-extrabold leading-tight tracking-[-0.04em] text-[#0F172A]">
                  MS Inventory
                </div>
                <div className="truncate text-[12px] font-medium text-[#64748B]">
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Zoho Inventory-Style Navigation Structure */}
        <nav
          aria-label="Primary navigation"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-1"
        >
          {/* Home */}
          <Link
            href={TOP_HOME.href}
            title={compact ? TOP_HOME.label : undefined}
            className={`group flex min-h-[42px] items-center rounded-[12px] text-[14px] font-semibold transition-all duration-150 ${
              compact ? "justify-center px-0" : "gap-3 px-3.5"
            } ${
              isHome
                ? "bg-[#0057A8] text-white shadow-[var(--shadow-btn-blue)]"
                : "text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            }`}
          >
            <Home
              className={`h-[18px] w-[18px] shrink-0 ${
                isHome ? "text-white" : "text-[#64748B] group-hover:text-[#0F172A]"
              }`}
              strokeWidth={1.75}
            />
            {!compact && <span className="truncate">{TOP_HOME.label}</span>}
          </Link>

          {/* Items, Inventory, Sales, Purchases */}
          <div className="pt-1 space-y-1">
            {NAV_GROUPS.map((group) => {
              const Icon = group.icon;
              const isOpen = !!openGroups[group.key];
              const groupActive = group.items.some((i) => isItemActive(i));
              return (
                <div key={group.key}>
                  <button
                    type="button"
                    title={compact ? group.label : undefined}
                    aria-expanded={compact ? undefined : isOpen}
                    onClick={() => {
                      if (compact) {
                        setCollapsed(false);
                        setOpenGroups((prev) => ({ ...prev, [group.key]: true }));
                      } else {
                        setOpenGroups((prev) => ({
                          ...prev,
                          [group.key]: !prev[group.key],
                        }));
                      }
                    }}
                    className={`group flex min-h-[40px] w-full items-center rounded-[12px] text-[14px] font-semibold transition-colors duration-150 cursor-pointer ${
                      compact ? "justify-center px-0" : "justify-between px-3.5"
                    } ${
                      groupActive && compact
                        ? "bg-[#0057A8] text-white shadow-[var(--shadow-btn-blue)]"
                        : groupActive
                          ? "text-[#0F172A] bg-[#F8FAFC]"
                          : "text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${
                          groupActive && compact
                            ? "text-white"
                            : groupActive
                              ? "text-[#0057A8]"
                              : "text-[#64748B] group-hover:text-[#0F172A]"
                        }`}
                        strokeWidth={1.75}
                      />
                      {!compact && <span className="truncate">{group.label}</span>}
                    </span>
                    {!compact &&
                      (isOpen ? (
                        <ChevronDown
                          className="h-4 w-4 shrink-0 text-[#94A3B8]"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-[#94A3B8]"
                          strokeWidth={1.75}
                        />
                      ))}
                  </button>

                  {!compact && isOpen && (
                    <div className="mt-0.5 ml-[22px] space-y-0.5 border-l border-[#E2E8F0] pl-2.5 pb-1">
                      {group.items.map((item) => {
                        const active = isItemActive(item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setQueryString(item.href.includes("?") ? `?${item.href.split("?")[1]}` : "")}
                            className={`flex min-h-[36px] items-center rounded-[10px] px-3 py-1.5 text-[14px] transition-colors duration-150 ${
                              active
                                ? "bg-[#EFF6FF] font-semibold text-[#0057A8]"
                                : "font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                            }`}
                          >
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Reports & Documents */}
          <div className="mt-2 border-t border-[#E2E8F0] pt-2 space-y-1">
            {BOTTOM_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={compact ? item.label : undefined}
                  className={`group flex min-h-[40px] items-center rounded-[12px] text-[14px] font-semibold transition-all duration-150 ${
                    compact ? "justify-center px-0" : "gap-3 px-3.5"
                  } ${
                    active
                      ? "bg-[#0057A8] text-white shadow-[var(--shadow-btn-blue)]"
                      : "text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? "text-white" : "text-[#64748B] group-hover:text-[#0F172A]"
                    }`}
                    strokeWidth={1.75}
                  />
                  {!compact && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}

            {/* Configure Features */}
            <button
              type="button"
              title={compact ? "Configure Features" : undefined}
              onClick={() => setFeaturesOpen(true)}
              className={`group flex min-h-[40px] w-full items-center rounded-[12px] text-[14px] font-semibold transition-colors duration-150 cursor-pointer ${
                compact ? "justify-center px-0" : "gap-3 px-3.5"
              } ${
                featuresOpen
                  ? "bg-[#EFF6FF] text-[#0057A8]"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <SlidersHorizontal
                className={`h-[18px] w-[18px] shrink-0 ${
                  featuresOpen ? "text-[#0057A8]" : "text-[#64748B] group-hover:text-[#0F172A]"
                }`}
                strokeWidth={1.75}
              />
              {!compact && <span className="truncate">Configure Features</span>}
            </button>
          </div>
        </nav>

        {/* Pinned User Profile at Sidebar Bottom */}
        <div className="relative shrink-0 border-t border-[#E2E8F0] p-3">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-expanded={profileOpen}
            aria-label="Open account menu"
            className={`flex w-full items-center rounded-[14px] p-2 text-left transition-colors duration-150 hover:bg-[#F8FAFC] cursor-pointer ${
              compact ? "justify-center" : "gap-3"
            }`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[13px] font-extrabold text-[#0057A8] ring-1 ring-[#BFDBFE]">
              {initials}
            </span>
            {!compact && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold leading-tight text-[#0F172A]">
                    {user.displayName}
                  </span>
                  <span className="block truncate text-[12px] font-medium text-[#64748B]">
                    {user.email}
                  </span>
                </span>
                <ChevronsUpDown
                  className="h-4 w-4 shrink-0 text-[#94A3B8]"
                  strokeWidth={1.75}
                />
              </>
            )}
          </button>

          {profileOpen && (
            <div
              className={`animate-ds-pop absolute z-50 w-64 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-[var(--shadow-popover)] ${
                compact
                  ? "bottom-3 left-[calc(100%+12px)]"
                  : "bottom-[calc(100%+8px)] left-3 right-3 w-auto"
              }`}
            >
              <div className="border-b border-[#E2E8F0] px-3 py-2.5">
                <p className="truncate text-[14px] font-bold text-[#0F172A]">{user.displayName}</p>
                <p className="truncate text-[12px] font-medium text-[#64748B]">{user.email}</p>
                {user.companyName && (
                  <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569]">
                    <Building2 className="h-3 w-3" strokeWidth={1.75} />
                    <span className="truncate max-w-[160px]">{user.companyName}</span>
                  </p>
                )}
              </div>
              <div className="py-1 space-y-0.5">
                <Link
                  href="/app/c03-tax"
                  onClick={() => setProfileOpen(false)}
                  className="flex min-h-[40px] items-center gap-2.5 rounded-[10px] px-3 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0057A8]"
                >
                  <Settings className="h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
                  Company & Tax
                </Link>
                <Link
                  href="/app/c06-security"
                  onClick={() => setProfileOpen(false)}
                  className="flex min-h-[40px] items-center gap-2.5 rounded-[10px] px-3 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0057A8]"
                >
                  <ShieldCheck className="h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
                  Account Security
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setSyncOpen(true);
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0057A8] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
                  Sync Centre
                </button>
              </div>
              <div className="border-t border-[#E2E8F0] pt-1">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[14px] font-semibold text-[#D32F2F] hover:bg-[#FEF2F2] hover:text-[#B71C1C] cursor-pointer"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#1E293B] md:flex md:h-dvh md:gap-4 md:overflow-hidden md:p-4 lg:gap-5 lg:p-5 print:h-auto print:overflow-visible print:p-0">
      {/* Desktop / Tablet Fixed-Height Clean White Floating Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:h-full md:min-h-0 rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-sidebar)] z-30 ${
          collapsed ? "w-[76px]" : "w-[248px] lg:w-[260px]"
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="animate-ds-fade fixed inset-0 z-50 flex bg-[#0F172A]/45 backdrop-blur-[2px] md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-[min(300px,86vw)] rounded-r-[24px] bg-[#FFFFFF] shadow-[var(--shadow-popover)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Fixed-Height Rounded Main Content Container (scrolls inside) */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#F8FAFC] md:h-full md:min-h-0 md:overflow-hidden md:rounded-[24px] lg:rounded-[28px] md:border md:border-[#E2E8F0] md:shadow-[var(--shadow-panel)] print:h-auto print:overflow-visible print:border-0 print:rounded-none">
        {/* 72px Top Header with Breadcrumbs */}
        <header className="sticky top-0 z-20 flex h-[72px] shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 px-4 backdrop-blur-sm md:static md:rounded-t-[24px] lg:rounded-t-[28px] md:px-6 lg:px-8 no-print">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="Toggle sidebar"
              className="hidden md:inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-transparent text-[#64748B] hover:border-[#E2E8F0] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex md:hidden h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex min-w-0 items-center gap-1.5 text-[14px]">
              {breadcrumbs.length === 1 && (
                <>
                  <Link
                    href="/app/a05-overview"
                    className="whitespace-nowrap font-semibold text-[#64748B] hover:text-[#0057A8]"
                  >
                    Workspace
                  </Link>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[#CBD5E1]"
                    strokeWidth={1.75}
                  />
                </>
              )}
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${idx}-${crumb.href}-${crumb.label}`}>
                    {idx > 0 && (
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[#CBD5E1]"
                        strokeWidth={1.75}
                      />
                    )}
                    {isLast ? (
                      <span className="truncate font-bold text-[#0F172A]">{crumb.label}</span>
                    ) : (
                      <Link
                        href={crumb.href}
                        className="truncate font-semibold text-[#64748B] hover:text-[#0057A8]"
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>

            <span className="truncate text-[15px] font-extrabold tracking-[-0.03em] text-[#0F172A] sm:hidden">
              {breadcrumbs[breadcrumbs.length - 1]?.label ?? "MS Inventory"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global Search"
              className="flex h-11 items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[14px] font-medium text-[#64748B] hover:border-[#0057A8]/50 hover:bg-[#FFFFFF] cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.75} />
              <span className="hidden xl:inline whitespace-nowrap">Search...</span>
              <kbd className="hidden 2xl:inline rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#64748B]">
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
                className="hidden 2xl:block h-11 max-w-[180px] truncate rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-[14px] font-semibold text-[#1E293B] focus:border-[#0057A8] focus:outline-none focus:ring-4 focus:ring-[#0057A8]/12"
              >
                {user.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            )}

            {/* Online/Offline & Sync Centre */}
            <button
              type="button"
              onClick={() => setSyncOpen(true)}
              className={`inline-flex h-11 items-center gap-1.5 rounded-[12px] border px-3 text-[12px] font-bold transition-colors cursor-pointer ${
                !online
                  ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]"
                  : "border-[#A7F3D0] bg-[#ECFDF5] text-[#11664D] hover:bg-[#D1FAE5]"
              }`}
              aria-label="Open Sync Centre"
            >
              {online ? (
                <Wifi className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <WifiOff className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span className="hidden lg:inline">{online ? "Online" : "Offline"}</span>
            </button>

            {/* Sample Data Enable/Disable Toggle (right of Online) */}
            {!user.setupRequired && (
              <button
                type="button"
                disabled={sampleBusy || !online}
                onClick={() => void toggleSampleData()}
                title="Toggle 100 sample items & 10 contacts"
                className={`inline-flex h-11 items-center gap-1.5 rounded-[12px] border px-3 text-[12px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  sampleEnabled
                    ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#0057A8] hover:bg-[#DBEAFE]"
                    : "border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
                aria-label="Toggle sample data"
                aria-pressed={sampleEnabled}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    sampleEnabled ? "bg-[#0057A8]" : "bg-[#CBD5E1]"
                  }`}
                />
                <span className="hidden sm:inline">
                  {sampleBusy ? "Working..." : sampleEnabled ? "Sample: ON" : "Sample: OFF"}
                </span>
              </button>
            )}

            <Link
              href="/app/c01-alerts"
              aria-label="Notifications"
              className="hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </Link>

            {/* Quick Create Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickOpen((v) => !v)}
                className="inline-flex h-11 items-center gap-1.5 rounded-[12px] bg-[#0057A8] px-3.5 sm:px-4 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span className="hidden sm:inline">Quick</span>
              </button>
              {quickOpen && (
                <div
                  className="animate-ds-pop absolute right-0 mt-2 w-60 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-[var(--shadow-popover)] z-40"
                  onMouseLeave={() => setQuickOpen(false)}
                >
                  <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#94A3B8]">
                    Quick Actions
                  </p>
                  {[
                    { label: "Quick Entry", id: "A06", href: "/app/a06-quick" },
                    { label: "Purchase Receive", id: "P02", href: "/app/p02-receive" },
                    { label: "Invoice / Sell Now", id: "S06", href: "/app/s06-invoice" },
                    { label: "Other Receipt", id: "I03", href: "/app/i03-receipt" },
                    { label: "Issue Material", id: "I04", href: "/app/i04-issue" },
                    { label: "New Item", id: "M01", href: "/app/m01-item" },
                  ].map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      onClick={() => setQuickOpen(false)}
                      className="flex min-h-[40px] items-center justify-between rounded-[10px] px-3 py-2 text-[14px] font-semibold text-[#1E293B] hover:bg-[#EFF6FF] hover:text-[#0057A8]"
                    >
                      <span>{q.label}</span>
                      <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10px] font-bold text-[#64748B]">
                        {q.id}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Independently Scrollable Page Content Body */}
        <main
          ref={mainRef}
          className="min-h-0 flex-1 p-5 pb-28 sm:p-6 sm:pb-28 md:overflow-y-auto md:overscroll-contain md:pb-8 lg:p-8 print:overflow-visible"
        >
          {setupBlocked ? (
            <div className="mx-auto max-w-lg rounded-[20px] border border-[#FDE68A] bg-[#FFFBEB] p-6 text-center shadow-[var(--shadow-card)]">
              <p className="text-[16px] font-bold text-[#92400E]">
                Finish Business Setup to unlock your workspace
              </p>
              <p className="mt-1.5 text-[14px] font-medium text-[#1E293B]">
                Redirecting to Business Setup (A03)...
              </p>
              <Link
                href="/app/a03-setup"
                className="mt-4 inline-flex min-h-[44px] items-center rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white hover:bg-[#005097]"
              >
                Go to Business Setup
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<768px) */}
      <nav
        data-mobile-nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[68px] items-center justify-around border-t border-[#E2E8F0] bg-[#FFFFFF]/95 px-2 backdrop-blur-sm md:hidden no-print"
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
              className={`flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-bold transition-colors ${
                active ? "bg-[#EFF6FF] text-[#0057A8]" : "text-[#64748B]"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              {tab.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-bold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
        >
          <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
          More
        </button>
      </nav>

      {/* Configure Features Modal (Access to all secondary modules & settings) */}
      {featuresOpen && (
        <div
          className="animate-ds-fade fixed inset-0 z-[75] flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
          onClick={() => setFeaturesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configure Features"
            className="animate-ds-pop flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#EFF6FF] text-[#0057A8]">
                  <SlidersHorizontal className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-[19px] font-bold tracking-[-0.03em] text-[#0F172A]">
                    Configure Features & More Modules
                  </h2>
                  <p className="text-[13px] font-medium text-[#64748B]">
                    Open any industrial module, catalog tool, or workspace setting
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Configure Features"
                onClick={() => setFeaturesOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-[12px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#F8FAFC] p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleFeatureSections.map((sec) => {
                  const Icon = sec.icon;
                  return (
                    <div
                      key={sec.title}
                      className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)]"
                    >
                      <div className="mb-3 flex items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-[11px] ${sec.tone}`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <h3 className="text-[14px] font-bold text-[#0F172A]">{sec.title}</h3>
                      </div>
                      <ul className="space-y-1">
                        {sec.items.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setFeaturesOpen(false)}
                              className={`flex min-h-[36px] items-center justify-between rounded-[10px] px-2.5 py-1.5 text-[13px] transition-colors ${
                                pathname === item.href
                                  ? "bg-[#EFF6FF] font-bold text-[#0057A8]"
                                  : "font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0057A8]"
                              }`}
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="ml-2 rounded-full bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#64748B]">
                                {item.id}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#FFFFFF] px-6 py-4">
              <p className="text-[13px] font-medium text-[#64748B]">
                Enable or disable optional manufacturing modules in Inventory Preferences.
              </p>
              <Link
                href="/app/c05-preferences"
                onClick={() => setFeaturesOpen(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
              >
                Open Inventory Preferences
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="animate-ds-fade fixed inset-0 z-[70] flex items-start justify-center bg-[#0F172A]/45 p-4 pt-16 backdrop-blur-[2px]"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Global Search"
            className="animate-ds-pop w-full max-w-xl overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
              <Search className="h-5 w-5 shrink-0 text-[#64748B]" strokeWidth={1.75} />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items, SKUs, barcodes, contacts, or document numbers..."
                className="w-full bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[12px] font-bold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Esc
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-3">
              {searchQuery.trim() === "" ? (
                <div className="space-y-2 p-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#94A3B8]">
                    Quick jump
                  </p>
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    {[
                      { label: "Stock Explorer", id: "I01", href: "/app/i01-balances" },
                      { label: "Stock Ledger", id: "I02", href: "/app/i02-history" },
                      { label: "Purchase Receives", id: "P02", href: "/app/p02-receive" },
                      { label: "Invoices", id: "S06", href: "/app/s06-invoice" },
                      { label: "Quick Entry", id: "A06", href: "/app/a06-quick" },
                      { label: "Reports", id: "R01", href: "/app/r01-reports" },
                    ].map((s) => (
                      <Link
                        key={s.href}
                        href={s.href}
                        onClick={() => setSearchOpen(false)}
                        className="flex min-h-[44px] items-center justify-between rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-[14px] font-semibold text-[#1E293B] hover:border-[#0057A8]/50 hover:bg-[#EFF6FF] hover:text-[#0057A8]"
                      >
                        <span>{s.label}</span>
                        <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#64748B]">
                          {s.id}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="p-8 text-center text-[14px] font-medium text-[#64748B]">
                  No matching items, contacts, or documents found.
                </p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0]">
                  {searchResults.map((r) => (
                    <li key={`${r.type}-${r.id}`}>
                      <Link
                        href={r.href}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between rounded-[12px] px-3.5 py-3 hover:bg-[#F8FAFC]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-[#0F172A]">{r.title}</p>
                          <p className="truncate text-[13px] font-medium text-[#64748B]">
                            {r.subtitle}
                          </p>
                        </div>
                        <span className="ml-3 shrink-0 rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#475569]">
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

      <SyncCentreDrawer
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        companyReady={!user.setupRequired}
      />
    </div>
  );
}
