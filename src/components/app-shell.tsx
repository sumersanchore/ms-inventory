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
import {
  installSampleFetchInterceptor,
  isSampleModeEnabled,
  setSampleModeEnabled,
} from "@/client/sample-mode";
import {
  ROLE_PRESETS,
  getDemoRolePreview,
  setDemoRolePreview,
  navGroupAllowed,
  type PermissionMatrix,
  type TeamRole,
} from "@/lib/domain/rbac";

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
    label: "Stock",
    icon: Boxes,
    items: [
      { label: "Current Stock", href: "/app/i01-balances", matchPath: "/app/i01-balances" },
      { label: "Transfers", href: "/app/i05-transfer", matchPath: "/app/i05-transfer" },
      { label: "Physical Count", href: "/app/i07-count", matchPath: "/app/i07-count" },
      { label: "Adjustments", href: "/app/i06-adjust", matchPath: "/app/i06-adjust" },
      { label: "Reorder Alerts", href: "/app/i09-reorder", matchPath: "/app/i09-reorder" },
      { label: "Scan & Labels", href: "/app/i10-labels", matchPath: "/app/i10-labels" },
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
      { label: "Quotations", href: "/app/s01-quote", matchPath: "/app/s01-quote" },
      { label: "Sales Orders", href: "/app/s02-order", matchPath: "/app/s02-order" },
      {
        label: "Dispatch & Challans",
        href: "/app/s05-dispatch?view=challans",
        matchPath: "/app/s05-dispatch",
      },
      { label: "Invoices", href: "/app/s06-invoice", matchPath: "/app/s06-invoice" },
      {
        label: "Payments Received",
        href: "/app/f01-settlement?direction=in",
        matchPath: "/app/f01-settlement",
        matchQuery: ["direction", "in"],
      },
      { label: "Returns & Credits", href: "/app/s07-return", matchPath: "/app/s07-return" },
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
      { label: "Purchase Orders", href: "/app/p01-order", matchPath: "/app/p01-order" },
      { label: "Receive & QC", href: "/app/p02-receive", matchPath: "/app/p02-receive" },
      { label: "Bills", href: "/app/p04-bill", matchPath: "/app/p04-bill" },
      { label: "Expenses", href: "/app/f02-expense", matchPath: "/app/f02-expense" },
      {
        label: "Payments Made",
        href: "/app/f01-settlement?direction=out",
        matchPath: "/app/f01-settlement",
        matchQuery: ["direction", "out"],
      },
      { label: "Returns & Credits", href: "/app/p05-return", matchPath: "/app/p05-return" },
    ],
  },
];

const BOTTOM_LINKS: {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { label: "Reports", href: "/app/r01-reports", icon: BarChart3 },
  { label: "Settings", href: "/app/c03-tax", icon: Settings },
  { label: "Templates", href: "/app/c04-templates", icon: FolderOpen },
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
    tone: "bg-[#EEF3F8] text-[#0F4C81]",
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
    tone: "bg-[#EEF3F8] text-[#0F4C81]",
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
    tone: "bg-[#FBF5EB] text-[#9A5B00]",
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
    tone: "bg-[#EFEFEC] text-[#4B5057]",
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
    tone: "bg-[#FDF2F1] text-[#B42318]",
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
    tone: "bg-[#EEF3F8] text-[#0F4C81]",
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
  isMember?: boolean;
  role?: TeamRole;
  permissions?: PermissionMatrix | undefined;
  canViewCost?: boolean;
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
  const [previewRole, setPreviewRole] = useState<TeamRole>("owner");
  const isRealMember = Boolean(user.isMember);
  const effectiveRole: TeamRole = isRealMember ? (user.role ?? "storekeeper") : previewRole;
  const effectivePerms: PermissionMatrix = isRealMember
    ? (user.permissions ?? ROLE_PRESETS[effectiveRole].permissions)
    : ROLE_PRESETS[previewRole].permissions;

  useEffect(() => {
    if (isRealMember) return;
    const syncRole = () => setPreviewRole(getDemoRolePreview());
    const timer = window.setTimeout(syncRole, 0);
    window.addEventListener("ms-demo-role-change", syncRole);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("ms-demo-role-change", syncRole);
    };
  }, [isRealMember]);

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

  // Install local-only Sample Mode interceptor (never writes sample data to PostgreSQL)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSampleEnabled(isSampleModeEnabled());
    }, 0);
    const cleanup = installSampleFetchInterceptor(() => {
      toast.warning(
        "Sample Mode is read-only",
        "Turn Sample OFF to save real changes to your database.",
      );
    });
    return () => {
      window.clearTimeout(timer);
      cleanup();
    };
  }, [toast]);

  function toggleSampleData() {
    const next = !sampleEnabled;
    setSampleModeEnabled(next);
    setSampleEnabled(next);
    toast.success(
      next ? "Sample preview ON (local only)" : "Sample preview OFF",
      next
        ? "Showing Steel & Alloys demo data in your browser — nothing saved to database."
        : "Back to your real database.",
    );
    window.setTimeout(() => window.location.reload(), 200);
  }

  async function cleanAccountData() {
    if (sampleBusy) return;
    const ok = window.confirm(
      "Clean all business data from your database?\n\nUnposted items, contacts, and documents will be deleted. Records with locked stock history will be archived so nothing breaks.\n\nThis cannot be undone.",
    );
    if (!ok) return;
    setSampleBusy(true);
    try {
      setSampleModeEnabled(false);
      setSampleEnabled(false);
      const res = await fetch("/api/v1/settings/sample-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clean" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        archivedItems?: number;
        archivedParties?: number;
        cancelledDocs?: number;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        toast.error("Clean failed", json.message);
        return;
      }
      toast.success(
        "Workspace cleaned",
        `Archived ${json.archivedItems ?? 0} items, ${json.archivedParties ?? 0} contacts, cancelled ${json.cancelledDocs ?? 0} open docs.`,
      );
      window.setTimeout(() => window.location.reload(), 450);
    } catch {
      toast.error("Network error cleaning database.");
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
      <div className="flex h-full min-h-0 flex-col bg-[#16181D] text-[#E5E7EB]">
        {/* Brand Header */}
        <div
          className={`flex h-[54px] shrink-0 items-center border-b border-white/[0.08] ${
            compact ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/app/a05-overview"
            className="flex min-w-0 items-center gap-2.5 focus-visible:rounded-[4px]"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] bg-[#0F4C81] text-[11px] font-extrabold tracking-tight text-white">
              MS
            </div>
            {!compact && (
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold leading-tight text-white">
                  MS Inventory
                </div>
                <div className="truncate text-[10.5px] font-medium text-[#8B929E]">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-[5px] text-[#8B929E] hover:bg-white/10 hover:text-white cursor-pointer"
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
            className={`group relative flex min-h-[34px] items-center rounded-[5px] text-[13px] font-medium transition-colors ${
              compact ? "justify-center px-0" : "gap-2.5 px-2.5"
            } ${
              isHome
                ? "bg-white/[0.1] font-semibold text-white before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:bg-[#60A5FA]"
                : "text-[#B6BCC6] hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Home
              className={`h-[15px] w-[15px] shrink-0 ${
                isHome ? "text-white" : "text-[#7C838F] group-hover:text-white"
              }`}
              strokeWidth={1.75}
            />
            {!compact && <span className="truncate">{TOP_HOME.label}</span>}
          </Link>

          {/* Items, Inventory, Sales, Purchases */}
          <div className="pt-1 space-y-0.5">
            {NAV_GROUPS.filter((g) =>
              navGroupAllowed(effectiveRole, effectivePerms, g.key),
            ).map((group) => {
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
                    className={`group flex min-h-[34px] w-full items-center rounded-[5px] text-[13px] font-medium transition-colors cursor-pointer ${
                      compact ? "justify-center px-0" : "justify-between px-2.5"
                    } ${
                      groupActive
                        ? "bg-white/[0.07] font-semibold text-white"
                        : "text-[#B6BCC6] hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-[15px] w-[15px] shrink-0 ${
                          groupActive ? "text-white" : "text-[#7C838F] group-hover:text-white"
                        }`}
                        strokeWidth={1.75}
                      />
                      {!compact && <span className="truncate">{group.label}</span>}
                    </span>
                    {!compact &&
                      (isOpen ? (
                        <ChevronDown
                          className="h-3.5 w-3.5 shrink-0 text-[#6F7682]"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-[#6F7682]"
                          strokeWidth={1.75}
                        />
                      ))}
                  </button>

                  {!compact && isOpen && (
                    <div className="mt-0.5 ml-[19px] space-y-0.5 border-l border-white/[0.08] pl-2.5 pb-1">
                      {group.items.map((item) => {
                        const active = isItemActive(item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setQueryString(item.href.includes("?") ? `?${item.href.split("?")[1]}` : "")}
                            className={`flex min-h-[30px] items-center rounded-[4px] px-2 text-[12.5px] transition-colors ${
                              active
                                ? "bg-white/[0.1] font-semibold text-white"
                                : "font-normal text-[#969DA8] hover:bg-white/[0.05] hover:text-white"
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
          <div className="mt-2 border-t border-white/[0.08] pt-2 space-y-0.5">
            {BOTTOM_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={compact ? item.label : undefined}
                  className={`group flex min-h-[34px] items-center rounded-[5px] text-[13px] font-medium transition-colors ${
                    compact ? "justify-center px-0" : "gap-2.5 px-2.5"
                  } ${
                    active
                      ? "bg-white/[0.1] font-semibold text-white"
                      : "text-[#B6BCC6] hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-[15px] w-[15px] shrink-0 ${
                      active ? "text-white" : "text-[#7C838F] group-hover:text-white"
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
              className={`group flex min-h-[34px] w-full items-center rounded-[5px] text-[13px] font-medium transition-colors cursor-pointer ${
                compact ? "justify-center px-0" : "gap-2.5 px-2.5"
              } ${
                featuresOpen
                  ? "bg-white/10 text-white"
                  : "text-[#969DA8] hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <SlidersHorizontal
                className={`h-[15px] w-[15px] shrink-0 ${
                  featuresOpen ? "text-white" : "text-[#7C838F] group-hover:text-white"
                }`}
                strokeWidth={1.75}
              />
              {!compact && <span className="truncate">Configure Features</span>}
            </button>
          </div>
        </nav>

        {/* Pinned User Profile at Sidebar Bottom */}
        <div className="relative shrink-0 border-t border-white/[0.08] p-2">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-expanded={profileOpen}
            aria-label="Open account menu"
            className={`flex w-full items-center rounded-[5px] p-1.5 text-left transition-colors hover:bg-white/[0.06] cursor-pointer ${
              compact ? "justify-center" : "gap-2.5"
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] bg-[#0F4C81] text-[11px] font-bold text-white">
              {initials}
            </span>
            {!compact && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold leading-tight text-white">
                    {user.displayName}
                  </span>
                  <span className="block truncate text-[10.5px] text-[#8B929E]">
                    {user.email}
                  </span>
                </span>
                <ChevronsUpDown
                  className="h-3.5 w-3.5 shrink-0 text-[#6F7682]"
                  strokeWidth={1.75}
                />
              </>
            )}
          </button>

          {profileOpen && (
            <div
              className={`animate-ds-pop absolute z-50 w-64 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-2 shadow-[var(--shadow-popover)] ${
                compact
                  ? "bottom-3 left-[calc(100%+12px)]"
                  : "bottom-[calc(100%+8px)] left-3 right-3 w-auto"
              }`}
            >
              <div className="border-b border-[#E2E2DD] px-3 py-2.5">
                <p className="truncate text-[14px] font-bold text-[#141517]">{user.displayName}</p>
                <p className="truncate text-[12px] font-medium text-[#5A5F66]">{user.email}</p>
                {isRealMember && (
                  <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#EEF3F8] px-2 py-0.5 text-[11px] font-bold text-[#0F4C81]">
                    {ROLE_PRESETS[effectiveRole]?.label ?? effectiveRole}
                  </p>
                )}
                {user.companyName && (
                  <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#EFEFEC] px-2 py-0.5 text-[11px] font-bold text-[#4B5057]">
                    <Building2 className="h-3 w-3" strokeWidth={1.75} />
                    <span className="truncate max-w-[160px]">{user.companyName}</span>
                  </p>
                )}
              </div>
              <div className="py-1 space-y-0.5">
                {!isRealMember && (
                  <>
                    <Link
                      href="/app/m10-people"
                      onClick={() => setProfileOpen(false)}
                      className="flex min-h-[40px] items-center gap-2.5 rounded-[10px] px-3 text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] hover:text-[#0F4C81]"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#5A5F66]" strokeWidth={1.75} />
                      Team &amp; Access
                    </Link>
                    <Link
                      href="/app/c03-tax"
                      onClick={() => setProfileOpen(false)}
                      className="flex min-h-[40px] items-center gap-2.5 rounded-[10px] px-3 text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] hover:text-[#0F4C81]"
                    >
                      <Settings className="h-4 w-4 text-[#5A5F66]" strokeWidth={1.75} />
                      Company & Tax
                    </Link>
                    <Link
                      href="/app/c06-security"
                      onClick={() => setProfileOpen(false)}
                      className="flex min-h-[40px] items-center gap-2.5 rounded-[10px] px-3 text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] hover:text-[#0F4C81]"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#5A5F66]" strokeWidth={1.75} />
                      Account Security
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setSyncOpen(true);
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] hover:text-[#0F4C81] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-[#5A5F66]" strokeWidth={1.75} />
                  Sync Centre
                </button>
              </div>
              <div className="border-t border-[#E2E2DD] pt-1 space-y-0.5">
                {!user.setupRequired && !isRealMember && (
                  <button
                    type="button"
                    disabled={sampleBusy || !online}
                    onClick={() => {
                      setProfileOpen(false);
                      void cleanAccountData();
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] font-semibold text-[#9A5B00] hover:bg-[#FBF5EB] cursor-pointer disabled:opacity-50"
                  >
                    <Database className="h-4 w-4" strokeWidth={1.75} />
                    Clean database data
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[14px] font-semibold text-[#B42318] hover:bg-[#FDF2F1] hover:text-[#911C13] cursor-pointer"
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
    <div className="min-h-screen bg-[#F6F6F4] text-[#22252A] md:flex md:h-dvh md:overflow-hidden print:h-auto print:overflow-visible">
      {/* Desktop / Tablet Anchored Full-Height Matte Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-150 md:h-full md:min-h-0 border-r border-[#1F232B] bg-[#16181D] z-30 ${
          collapsed ? "w-[60px]" : "w-[224px]"
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="animate-ds-fade fixed inset-0 z-50 flex bg-[#141517]/50 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-[min(280px,84vw)] bg-[#16181D] shadow-[var(--shadow-popover)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Full-Bleed Crisp Workspace Container */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#F6F6F4] md:h-full md:min-h-0 md:overflow-hidden print:h-auto print:overflow-visible">
        {/* 54px Slim Utility Top Bar */}
        <header className="sticky top-0 z-20 flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-[#E2E2DD] bg-[#FFFFFF] px-4 md:static md:px-6 no-print">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="Toggle sidebar"
              className="hidden md:inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-transparent text-[#5A5F66] hover:border-[#E2E2DD] hover:bg-[#FAFAF8] hover:text-[#141517] cursor-pointer"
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
              className="inline-flex md:hidden h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] text-[#141517] hover:bg-[#FAFAF8] cursor-pointer"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex min-w-0 items-center gap-1.5 text-[14px]">
              {breadcrumbs.length === 1 && (
                <>
                  <Link
                    href="/app/a05-overview"
                    className="whitespace-nowrap font-semibold text-[#5A5F66] hover:text-[#0F4C81]"
                  >
                    Workspace
                  </Link>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[#C9C9C2]"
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
                        className="h-4 w-4 shrink-0 text-[#C9C9C2]"
                        strokeWidth={1.75}
                      />
                    )}
                    {isLast ? (
                      <span className="truncate font-bold text-[#141517]">{crumb.label}</span>
                    ) : (
                      <Link
                        href={crumb.href}
                        className="truncate font-semibold text-[#5A5F66] hover:text-[#0F4C81]"
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>

            <span className="truncate text-[15px] font-extrabold tracking-[-0.03em] text-[#141517] sm:hidden">
              {breadcrumbs[breadcrumbs.length - 1]?.label ?? "MS Inventory"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global Search"
              className="flex h-8 items-center gap-2 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 text-[12.5px] font-medium text-[#5A5F66] hover:border-[#0F4C81]/50 hover:bg-[#FFFFFF] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[#5A5F66]" strokeWidth={1.75} />
              <span className="hidden xl:inline whitespace-nowrap">Search...</span>
              <kbd className="hidden 2xl:inline rounded-[4px] border border-[#E2E2DD] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5A5F66]">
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
                className="hidden 2xl:block h-8 max-w-[180px] truncate rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-2.5 text-[12.5px] font-medium text-[#22252A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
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
              className={`inline-flex h-8 items-center gap-1.5 rounded-[5px] border px-2.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                !online
                  ? "border-[#E7D1AE] bg-[#FBF5EB] text-[#9A5B00] hover:bg-[#F5E7CE]"
                  : "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81] hover:bg-[#DCE6F0]"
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

            {/* Local Sample Data Preview Toggle (zero DB writes) */}
            {!user.setupRequired && (
              <button
                type="button"
                disabled={sampleBusy}
                onClick={toggleSampleData}
                title="Preview Steel & Alloys sample data locally (never saved to database)"
                className={`inline-flex h-8 items-center gap-1.5 rounded-[5px] border px-2.5 text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  sampleEnabled
                    ? "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81] hover:bg-[#DCE6F0]"
                    : "border-[#E2E2DD] bg-[#FFFFFF] text-[#5A5F66] hover:border-[#C9C9C2] hover:bg-[#FAFAF8] hover:text-[#141517]"
                }`}
                aria-label="Toggle sample data"
                aria-pressed={sampleEnabled}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    sampleEnabled ? "bg-[#0F4C81]" : "bg-[#C9C9C2]"
                  }`}
                />
                <span className="hidden sm:inline">
                  {sampleBusy ? "Cleaning..." : sampleEnabled ? "Sample: ON" : "Sample: OFF"}
                </span>
              </button>
            )}

            <Link
              href="/app/c01-alerts"
              aria-label="Notifications"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] text-[#5A5F66] hover:border-[#C9C9C2] hover:bg-[#FAFAF8] hover:text-[#141517]"
            >
              <Bell className="h-[15px] w-[15px]" strokeWidth={1.75} />
            </Link>

            {/* Quick Create Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickOpen((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-[5px] bg-[#0F4C81] px-3 text-[12.5px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span className="hidden sm:inline">Quick</span>
              </button>
              {quickOpen && (
                <div
                  className="animate-ds-pop absolute right-0 mt-2 w-60 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-2 shadow-[var(--shadow-popover)] z-40"
                  onMouseLeave={() => setQuickOpen(false)}
                >
                  <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#94A3B8]">
                    Quick Actions
                  </p>
                  {[
                    { label: "New Item", hint: "Product or material", href: "/app/m01-item" },
                    { label: "Quick Stock Entry", hint: "Fast in / out", href: "/app/a06-quick" },
                    { label: "Receive Purchase", hint: "Goods arriving", href: "/app/p02-receive" },
                    { label: "New Invoice / Sell", hint: "Bill a customer", href: "/app/s06-invoice" },
                    { label: "New Contact", hint: "Customer or vendor", href: "/app/m08-parties" },
                    { label: "Record Payment", hint: "Money in / out", href: "/app/f01-settlement" },
                    { label: "Add Expense", hint: "Freight, power, etc.", href: "/app/f02-expense" },
                  ].map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      onClick={() => setQuickOpen(false)}
                      className="flex min-h-[42px] flex-col justify-center rounded-[10px] px-3 py-1.5 transition hover:bg-[#EEF3F8]"
                    >
                      <span className="text-[13px] font-bold text-[#141517]">{q.label}</span>
                      <span className="text-[11px] font-medium text-[#5A5F66]">{q.hint}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Slim Role Preview Banner (Owner only) */}
        {!isRealMember && previewRole !== "owner" && !setupBlocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7D1AE] bg-[#FFF8EB] px-4 py-1.5 text-[12px] font-semibold text-[#7A4B00] md:px-6 lg:px-8 no-print">
            <span>
              <strong>Previewing as {ROLE_PRESETS[previewRole].label}</strong> — Sidebar shows only the modules this role can access.
            </span>
            <button
              type="button"
              onClick={() => setDemoRolePreview("owner")}
              className="rounded-[5px] border border-[#E7D1AE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#7A4B00] hover:bg-[#FBF5EB] cursor-pointer"
            >
              Switch back to Owner
            </button>
          </div>
        )}

        {/* Slim Local Sample Preview Banner */}
        {sampleEnabled && !setupBlocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5D6E6] bg-[#EEF3F8] px-4 py-2 text-[12px] font-semibold text-[#023969] md:px-6 lg:px-8 no-print">
            <span>
              <strong>Sample Preview Mode (Local Only)</strong> — Showing Steel &amp; Alloys demo data. Nothing here is saved in your database.
            </span>
            <button
              type="button"
              onClick={toggleSampleData}
              className="rounded-full bg-[#0F4C81] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#0B3A63] cursor-pointer"
            >
              Turn Sample OFF
            </button>
          </div>
        )}

        {/* Independently Scrollable Page Content Body */}
        <main
          ref={mainRef}
          className="min-h-0 flex-1 p-5 pb-28 sm:p-6 sm:pb-28 md:overflow-y-auto md:overscroll-contain md:pb-8 lg:p-8 print:overflow-visible"
        >
          {setupBlocked ? (
            <div className="mx-auto max-w-lg rounded-[6px] border border-[#E7D1AE] bg-[#FBF5EB] p-6 text-center">
              <p className="text-[16px] font-bold text-[#9A5B00]">
                Finish Business Setup to unlock your workspace
              </p>
              <p className="mt-1.5 text-[14px] font-medium text-[#22252A]">
                Redirecting to Business Setup (A03)...
              </p>
              <Link
                href="/app/a03-setup"
                className="mt-4 inline-flex min-h-[44px] items-center rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63]"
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
        className="fixed inset-x-0 bottom-0 z-30 flex h-[68px] items-center justify-around border-t border-[#E2E2DD] bg-[#FFFFFF]/95 px-2 backdrop-blur-sm md:hidden no-print"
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
              className={`flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-0.5 rounded-[5px] px-2 text-[11px] font-bold transition-colors ${
                active ? "bg-[#EEF3F8] text-[#0F4C81]" : "text-[#5A5F66]"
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
          className="flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-0.5 rounded-[5px] px-2 text-[11px] font-bold text-[#5A5F66] hover:bg-[#FAFAF8] hover:text-[#141517] cursor-pointer"
        >
          <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
          More
        </button>
      </nav>

      {/* Configure Features Modal (Access to all secondary modules & settings) */}
      {featuresOpen && (
        <div
          className="animate-ds-fade fixed inset-0 z-[75] flex items-center justify-center bg-[#141517]/45 p-4 backdrop-blur-[2px]"
          onClick={() => setFeaturesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configure Features"
            className="animate-ds-pop flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[8px] border border-[#E2E2DD] bg-[#FFFFFF] shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E2DD] px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[5px] bg-[#EEF3F8] text-[#0F4C81]">
                  <SlidersHorizontal className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-[19px] font-bold tracking-[-0.03em] text-[#141517]">
                    Configure Features & More Modules
                  </h2>
                  <p className="text-[13px] font-medium text-[#5A5F66]">
                    Open any industrial module, catalog tool, or workspace setting
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Configure Features"
                onClick={() => setFeaturesOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-[5px] text-[#5A5F66] hover:bg-[#EFEFEC] hover:text-[#141517] cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#FAFAF8] p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleFeatureSections.map((sec) => {
                  const Icon = sec.icon;
                  return (
                    <div
                      key={sec.title}
                      className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-4"
                    >
                      <div className="mb-3 flex items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-[11px] ${sec.tone}`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <h3 className="text-[14px] font-bold text-[#141517]">{sec.title}</h3>
                      </div>
                      <ul className="space-y-1">
                        {sec.items.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setFeaturesOpen(false)}
                              className={`flex min-h-[36px] items-center justify-between rounded-[10px] px-2.5 py-1.5 text-[13px] transition-colors ${
                                pathname === item.href
                                  ? "bg-[#EEF3F8] font-bold text-[#0F4C81]"
                                  : "font-medium text-[#4B5057] hover:bg-[#FAFAF8] hover:text-[#0F4C81]"
                              }`}
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="ml-2 rounded-full bg-[#EFEFEC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5A5F66]">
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E2DD] bg-[#FFFFFF] px-6 py-4">
              <p className="text-[13px] font-medium text-[#5A5F66]">
                Enable or disable optional manufacturing modules in Inventory Preferences.
              </p>
              <Link
                href="/app/c05-preferences"
                onClick={() => setFeaturesOpen(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63]"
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
          className="animate-ds-fade fixed inset-0 z-[70] flex items-start justify-center bg-[#141517]/45 p-4 pt-16 backdrop-blur-[2px]"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Global Search"
            className="animate-ds-pop w-full max-w-xl overflow-hidden rounded-[8px] border border-[#E2E2DD] bg-[#FFFFFF] shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[#E2E2DD] px-5 py-3.5">
              <Search className="h-5 w-5 shrink-0 text-[#5A5F66]" strokeWidth={1.75} />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items, SKUs, barcodes, contacts, or document numbers..."
                className="w-full bg-transparent text-[15px] font-medium text-[#141517] placeholder:text-[#94A3B8] outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-[10px] border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 py-1 text-[12px] font-bold text-[#5A5F66] hover:text-[#141517] cursor-pointer"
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
                        className="flex min-h-[44px] items-center justify-between rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-3.5 py-2 text-[14px] font-semibold text-[#22252A] hover:border-[#0F4C81]/50 hover:bg-[#EEF3F8] hover:text-[#0F4C81]"
                      >
                        <span>{s.label}</span>
                        <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#5A5F66]">
                          {s.id}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="p-8 text-center text-[14px] font-medium text-[#5A5F66]">
                  No matching items, contacts, or documents found.
                </p>
              ) : (
                <ul className="divide-y divide-[#E2E2DD]">
                  {searchResults.map((r) => (
                    <li key={`${r.type}-${r.id}`}>
                      <Link
                        href={r.href}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between rounded-[5px] px-3.5 py-3 hover:bg-[#FAFAF8]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-[#141517]">{r.title}</p>
                          <p className="truncate text-[13px] font-medium text-[#5A5F66]">
                            {r.subtitle}
                          </p>
                        </div>
                        <span className="ml-3 shrink-0 rounded-full border border-[#E2E2DD] bg-[#EFEFEC] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#4B5057]">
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
