"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Decimal from "decimal.js";
import {
  Plus,
  Search,
  Sparkles,
  Copy,
  Pencil,
  Eye,
  X,
  ArrowUpRight,
  Package,
  AlertTriangle,
  Wrench,
  Barcode,
  Printer,
  History,
  ArrowDownToLine,
  ArrowUpFromLine,
  Tag,
  Ruler,
  FileText,
  Layers,
  Check,
  LayoutGrid,
  List,
  Boxes,
  ShoppingBag,
  Cpu,
  Recycle,
  Box,
  Droplets,
  Cog,
  TrendingUp,
} from "lucide-react";
import { useOfflineSyncState } from "@/components/sync-centre";
import { Code128Preview } from "@/components/barcode-widgets";
import {
  attempt,
  button,
  Field,
  input,
  money,
  obj,
  panel,
  Primary,
  Toggle,
  type Props,
  type Row,
  type Values,
} from "./common";
import { NewNode, NewUnit, QuickCreateModal } from "./masters";

const KIND_META: Record<
  string,
  { label: string; prefix: string; badge: string; icon: typeof Package }
> = {
  raw: {
    label: "Raw Material",
    prefix: "RM",
    badge: "bg-[#EEF3F8] text-[#0F4C81] border-[#C5D6E6]",
    icon: Layers,
  },
  raw_material: {
    label: "Raw Material",
    prefix: "RM",
    badge: "bg-[#EEF3F8] text-[#0F4C81] border-[#C5D6E6]",
    icon: Layers,
  },
  "semi-finished": {
    label: "Semi-Finished",
    prefix: "SF",
    badge: "bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]",
    icon: Cpu,
  },
  semi_finished: {
    label: "Semi-Finished",
    prefix: "SF",
    badge: "bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]",
    icon: Cpu,
  },
  finished: {
    label: "Finished Good",
    prefix: "FG",
    badge: "bg-[#EEF3F8] text-[#0F4C81] border-[#C5D6E6]",
    icon: Boxes,
  },
  resale: {
    label: "Resale",
    prefix: "RS",
    badge: "bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]",
    icon: ShoppingBag,
  },
  consumable: {
    label: "Consumable",
    prefix: "CN",
    badge: "bg-[#FBF5EB] text-[#9A5B00] border-[#E7D1AE]",
    icon: Droplets,
  },
  spare: {
    label: "Spare Part",
    prefix: "SP",
    badge: "bg-[#EFEFEC] text-[#334155] border-[#C9C9C2]",
    icon: Cog,
  },
  packaging: {
    label: "Packaging",
    prefix: "PK",
    badge: "bg-[#FDF4FF] text-[#86198F] border-[#F5D0FE]",
    icon: Box,
  },
  scrap: {
    label: "Scrap",
    prefix: "SC",
    badge: "bg-[#FDF2F1] text-[#991B1B] border-[#F0C9C6]",
    icon: Recycle,
  },
  tool: {
    label: "Tool / Asset",
    prefix: "TL",
    badge: "bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]",
    icon: Wrench,
  },
  service: {
    label: "Service",
    prefix: "SV",
    badge: "bg-[#FAFAF8] text-[#4B5057] border-[#C9C9C2]",
    icon: Sparkles,
  },
};

const KIND_LIST = [
  "raw",
  "semi-finished",
  "finished",
  "resale",
  "consumable",
  "spare",
  "packaging",
  "scrap",
  "tool",
  "service",
] as const;

const TRACKING_CARDS = [
  {
    value: "none",
    title: "Normal Stock",
    desc: "Just track total quantity in each warehouse.",
  },
  {
    value: "lot",
    title: "Batch & Expiry",
    desc: "Track lot numbers, coils, heats or expiry dates.",
  },
  {
    value: "serial",
    title: "Serial Numbers",
    desc: "Track every single piece uniquely (machines, tools).",
  },
] as const;

const TAX_SLABS = ["0", "5", "12", "18", "28"];

const FILTER_CHIPS = [
  { id: "all", label: "All" },
  { id: "raw", label: "Raw Material" },
  { id: "semi-finished", label: "Semi-Finished" },
  { id: "finished", label: "Finished" },
  { id: "resale", label: "Resale" },
  { id: "consumable", label: "Consumable" },
  { id: "low", label: "Low / Out" },
  { id: "service", label: "Services" },
];

function kindInfo(k?: string) {
  return (k && KIND_META[k]) || KIND_META.raw!;
}

function normalizeKind(k?: string) {
  if (k === "raw_material") return "raw";
  if (k === "semi_finished") return "semi-finished";
  return k || "raw";
}

function dec(v?: string | null) {
  try {
    return new Decimal(v || "0");
  } catch {
    return new Decimal(0);
  }
}

function fmtQty(v?: string | null) {
  return dec(v).toDecimalPlaces(3).toString();
}

function marginInfo(purchase?: string | null, sales?: string | null) {
  const p = dec(purchase);
  const s = dec(sales);
  if (p.lte(0) || s.lte(0)) return null;
  const diff = s.minus(p);
  const pct = diff.div(s).times(100);
  return { diff, pct, negative: diff.lt(0) };
}

function generateSku(kind: string, existing: Row[]) {
  const prefix = kindInfo(kind).prefix;
  const taken = new Set(existing.map((i) => (i.sku || "").toUpperCase()));
  for (let i = 0; i < 20; i++) {
    const code = `${prefix}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    if (!taken.has(code)) return code;
  }
  return `${prefix}-${Date.now().toString().slice(-5)}`;
}

function generateBarcode() {
  let out = "890";
  for (let i = 0; i < 9; i++) out += Math.floor(Math.random() * 10);
  return out;
}

function safeHttps(url?: string | null) {
  if (!url) return "";
  return /^https:\/\//i.test(url) ? url : "";
}

function itemReorderLevel(itemId: string, rules: Row[]) {
  let total = new Decimal(0);
  let has = false;
  for (const r of rules) {
    if (r.item_id === itemId) {
      has = true;
      total = total.plus(dec(r.reorder_level));
    }
  }
  return has ? total : null;
}

function stockStatus(item: Row, rules: Row[]) {
  if (item.kind === "service") {
    return {
      key: "service",
      label: "Service",
      dot: "bg-[#5A5F66]",
      cls: "bg-[#EFEFEC] text-[#4B5057] border-[#C9C9C2]",
      barPct: 0,
      barColor: "bg-[#94A3B8]",
    };
  }
  const owned = dec(item.owned_qty);
  const reorder = itemReorderLevel(item.id, rules);
  if (owned.lte(0)) {
    return {
      key: "out",
      label: "Out of stock",
      dot: "bg-[#DC2626]",
      cls: "bg-[#FDF2F1] text-[#911C13] border-[#F0C9C6]",
      barPct: 4,
      barColor: "bg-[#DC2626]",
    };
  }
  if (reorder && owned.lte(reorder)) {
    const pct = Math.max(12, Math.min(100, owned.div(reorder.times(1.5)).times(100).toNumber()));
    return {
      key: "low",
      label: "Low stock",
      dot: "bg-[#D97706]",
      cls: "bg-[#FBF5EB] text-[#9A5B00] border-[#E7D1AE]",
      barPct: pct,
      barColor: "bg-[#D97706]",
    };
  }
  return {
    key: "ok",
    label: "In stock",
    dot: "bg-[#0F4C81]",
    cls: "bg-[#EEF3F8] text-[#0F4C81] border-[#C5D6E6]",
    barPct: reorder
      ? Math.max(40, Math.min(100, owned.div(reorder.times(2)).times(100).toNumber()))
      : 100,
    barColor: "bg-[#0F4C81]",
  };
}

function ItemThumb({
  image,
  name,
  sku,
  size = "md",
}: {
  image?: string | null | undefined;
  name?: string | null | undefined;
  sku?: string | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const src = safeHttps(image);
  const cls =
    size === "lg"
      ? "h-16 w-16 rounded-[6px] text-[20px]"
      : size === "sm"
        ? "h-10 w-10 rounded-[11px] text-[12px]"
        : "h-12 w-12 rounded-[13px] text-[14px]";
  const initials = (name || sku || "IT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name || "Item"}
        className={`${cls} shrink-0 border border-[#E2E2DD] bg-[#FAFAF8] object-cover`}
      />
    );
  }
  return (
    <div
      className={`${cls} flex shrink-0 items-center justify-center border border-[#C5D6E6] bg-gradient-to-br from-[#EEF3F8] to-[#DCE6F0] font-extrabold text-[#0F4C81]`}
      aria-hidden="true"
    >
      {initials || "IT"}
    </div>
  );
}

function CopyChip({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title={`Copy ${label ?? value}`}
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        });
      }}
      className="inline-flex items-center gap-1 rounded-[6px] bg-[#EFEFEC] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#334155] transition hover:bg-[#E2E2DD] hover:text-[#141517] cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="h-2.5 w-2.5 text-[#0F4C81]" />
          <span className="font-sans text-[#0F4C81]">Copied</span>
        </>
      ) : (
        value
      )}
    </button>
  );
}

type Mode =
  | { kind: "list" }
  | { kind: "create"; seed?: Row | undefined }
  | { kind: "edit"; item: Row };

export function ItemModule({ data, send }: Props) {
  const { online } = useOfflineSyncState();
  const searchRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>(() =>
    data.items.length === 0 ? { kind: "create" } : { kind: "list" },
  );
  const [detail, setDetail] = useState<Row | undefined>();
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");
  const [catFilter, setCatFilter] = useState("");
  const [sort, setSort] = useState<"name" | "stock_desc" | "stock_asc" | "rate_desc">("name");
  const [view, setView] = useState<"table" | "grid">("table");
  const [selected, setSelected] = useState<string[]>([]);

  const rules = useMemo(() => data.reorderRules ?? [], [data.reorderRules]);

  // Press "/" to focus search, "Esc" to close drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape" && detail) {
        setDetail(undefined);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: data.items.length, low: 0, service: 0 };
    let totalValue = new Decimal(0);
    for (const item of data.items) {
      const nk = normalizeKind(item.kind);
      map[nk] = (map[nk] ?? 0) + 1;
      if (item.kind === "service") continue;
      totalValue = totalValue.plus(dec(item.carrying_value));
      const st = stockStatus(item, rules);
      if (st.key === "out" || st.key === "low") map.low = (map.low ?? 0) + 1;
    }
    return { map, totalValue };
  }, [data.items, rules]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.items.filter((item) => {
      if (chip === "low") {
        const st = stockStatus(item, rules);
        if (st.key !== "low" && st.key !== "out") return false;
      } else if (chip !== "all") {
        if (normalizeKind(item.kind) !== chip) return false;
      }
      if (catFilter && item.category_id !== catFilter) return false;
      if (!q) return true;
      return [item.name, item.sku, item.barcode, item.hsn_sac, item.category_name, item.brand_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
    return [...list].sort((a, b) => {
      if (sort === "stock_desc") return dec(b.owned_qty).cmp(dec(a.owned_qty));
      if (sort === "stock_asc") return dec(a.owned_qty).cmp(dec(b.owned_qty));
      if (sort === "rate_desc") return dec(b.sales_rate).cmp(dec(a.sales_rate));
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [data.items, rules, chip, catFilter, search, sort]);

  const allVisibleSelected = visible.length > 0 && visible.every((i) => selected.includes(i.id));
  const hasFilters = Boolean(search || chip !== "all" || catFilter);

  function toggleSelect(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    if (allVisibleSelected) {
      setSelected((prev) => prev.filter((id) => !visible.some((v) => v.id === id)));
    } else {
      setSelected((prev) => Array.from(new Set([...prev, ...visible.map((v) => v.id)])));
    }
  }

  function openCreate(seed?: Row) {
    setDetail(undefined);
    setMode({ kind: "create", seed });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openEdit(item: Row) {
    setDetail(undefined);
    setMode({ kind: "edit", item });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const showInlineEmptyEditor = data.items.length === 0 && mode.kind === "create";

  return (
    <div className="space-y-5 min-w-0">
      {/* KPI Strip */}
      {data.items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Total Items"
            value={String(counts.map.all ?? 0)}
            sub={`${counts.map.finished ?? 0} finished · ${counts.map.raw ?? 0} raw`}
            icon={<Package className="h-4 w-4 text-[#0F4C81]" strokeWidth={2} />}
            iconBg="bg-[#EEF3F8]"
            active={chip === "all"}
            onClick={() => setChip("all")}
          />
          <StatCard
            label="Stock Value"
            value={money(counts.totalValue.toString())}
            sub="Confirmed carrying cost"
            icon={<TrendingUp className="h-4 w-4 text-[#0F4C81]" strokeWidth={2} />}
            iconBg="bg-[#EEF3F8]"
          />
          <StatCard
            label="Low / Out of Stock"
            value={String(counts.map.low ?? 0)}
            sub={(counts.map.low ?? 0) > 0 ? "Needs attention" : "All stocked well"}
            icon={<AlertTriangle className="h-4 w-4 text-[#9A5B00]" strokeWidth={2} />}
            iconBg={(counts.map.low ?? 0) > 0 ? "bg-[#FDF2F1]" : "bg-[#FBF5EB]"}
            highlight={(counts.map.low ?? 0) > 0}
            active={chip === "low"}
            onClick={() => setChip("low")}
          />
          <StatCard
            label="Services"
            value={String(counts.map.service ?? 0)}
            sub="Non-stock items"
            icon={<Wrench className="h-4 w-4 text-[#4B5057]" strokeWidth={2} />}
            iconBg="bg-[#EFEFEC]"
            active={chip === "service"}
            onClick={() => setChip("service")}
          />
        </div>
      )}

      {/* Inline editor for brand-new companies with 0 items */}
      {showInlineEmptyEditor && (
        <ItemEditor
          key={"empty-" + (mode.seed?.id ?? "blank")}
          data={data}
          send={send}
          seed={mode.seed}
          onDone={() => setMode({ kind: "list" })}
        />
      )}

      {/* Clean Focused Slide-Over Editor when items already exist */}
      {!showInlineEmptyEditor && mode.kind !== "list" && (
        <div
          className="animate-ds-fade fixed inset-0 z-[70] flex justify-end bg-[#141517]/45 backdrop-blur-[2px]"
          onClick={() => setMode({ kind: "list" })}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={mode.kind === "edit" ? `Edit ${mode.item.name}` : "New item"}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-4xl overflow-y-auto border-l border-[#E2E2DD] bg-[#FAFAF8] p-4 shadow-[var(--shadow-popover)] sm:p-6"
          >
            <ItemEditor
              key={
                mode.kind === "edit"
                  ? "edit-" + mode.item.id
                  : "create-" + (mode.seed?.id ?? "blank")
              }
              data={data}
              send={send}
              record={mode.kind === "edit" ? mode.item : undefined}
              seed={mode.kind === "create" ? mode.seed : undefined}
              onDone={() => setMode({ kind: "list" })}
              onCancel={() => setMode({ kind: "list" })}
            />
          </div>
        </div>
      )}

      {/* Main Catalog Card */}
      <section className={panel}>
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[18px] font-extrabold tracking-[-0.02em] text-[#141517]">
              Catalog
            </h2>
            <span className="rounded-full border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 py-0.5 text-[12px] font-bold text-[#4B5057] tabular-nums">
              {visible.length} of {data.items.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Table / Grid toggle */}
            {data.items.length > 0 && (
              <div
                className="hidden items-center rounded-[11px] border border-[#E2E2DD] bg-[#FAFAF8] p-0.5 sm:inline-flex"
                role="group"
                aria-label="View mode"
              >
                <button
                  type="button"
                  onClick={() => setView("table")}
                  title="Table view"
                  aria-label="Table view"
                  className={`flex h-9 w-9 items-center justify-center rounded-[9px] transition cursor-pointer ${view === "table"
                    ? "bg-white text-[#0F4C81] shadow-sm"
                    : "text-[#5A5F66] hover:text-[#141517]"
                    }`}
                >
                  <List className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setView("grid")}
                  title="Card grid view"
                  aria-label="Card grid view"
                  className={`flex h-9 w-9 items-center justify-center rounded-[9px] transition cursor-pointer ${view === "grid"
                    ? "bg-white text-[#0F4C81] shadow-sm"
                    : "text-[#5A5F66] hover:text-[#141517]"
                    }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
              </div>
            )}
            <Link
              href="/app/m11-import"
              className="inline-flex min-h-[42px] items-center rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 text-[13px] font-semibold text-[#334155] transition hover:border-[#C9C9C2] hover:bg-[#FAFAF8]"
            >
              Import Excel
            </Link>
            <button
              type="button"
              onClick={() => openCreate()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[5px] bg-[#0F4C81] px-4 text-[14px] font-semibold text-white transition hover:bg-[#0B3A63] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              New item
            </button>
          </div>
        </div>

        {/* Search + Category + Sort */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5F66]" />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, SKU, barcode, HSN, brand…"
              aria-label="Search items"
              className="h-11 w-full rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] pl-10 pr-12 text-[14px] font-medium text-[#22252A] transition focus:border-[#0F4C81] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
            />
            {!search && (
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-[6px] border border-[#C9C9C2] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#5A5F66] sm:inline-block">
                /
              </kbd>
            )}
          </div>
          {data.categories.length > 0 && (
            <select
              aria-label="Filter by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-11 rounded-[5px] border border-[#E2E2DD] bg-white px-3 text-[13px] font-semibold text-[#22252A] focus:border-[#0F4C81] focus:outline-none sm:w-44"
            >
              <option value="">All categories</option>
              {data.categories
                .filter((c) => !c.archived_at)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          )}
          <select
            aria-label="Sort items"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="h-11 rounded-[5px] border border-[#E2E2DD] bg-white px-3 text-[13px] font-semibold text-[#22252A] focus:border-[#0F4C81] focus:outline-none sm:w-44"
          >
            <option value="name">Name (A–Z)</option>
            <option value="stock_desc">Stock (High–Low)</option>
            <option value="stock_asc">Stock (Low–High)</option>
            <option value="rate_desc">Price (High–Low)</option>
          </select>
        </div>

        {/* Filter Chips with Live Counts */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter items">
          {FILTER_CHIPS.map((c) => {
            const active = chip === c.id;
            const n = counts.map[c.id] ?? 0;
            if (c.id !== "all" && c.id !== "low" && n === 0 && !active) return null;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setChip(c.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition cursor-pointer ${active
                  ? "border-[#0F4C81] bg-[#0F4C81] text-white shadow-sm"
                  : "border-[#E2E2DD] bg-white text-[#4B5057] hover:border-[#C9C9C2] hover:bg-[#FAFAF8]"
                  }`}
              >
                <span>{c.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold tabular-nums ${active ? "bg-white/20 text-white" : "bg-[#EFEFEC] text-[#5A5F66]"
                    }`}
                >
                  {n}
                </span>
              </button>
            );
          })}
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setChip("all");
                setCatFilter("");
              }}
              className="ml-1 inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-[12px] font-bold text-[#0F4C81] hover:bg-[#EEF3F8] cursor-pointer"
            >
              <X className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        {/* Sticky Selection Bar */}
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] px-4 py-2.5">
            <span className="text-[13px] font-bold text-[#023969]">
              {selected.length} item{selected.length === 1 ? "" : "s"} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/app/i10-labels"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[#0F4C81] px-3.5 text-[12px] font-semibold text-white hover:bg-[#0B3A63]"
              >
                <Printer className="h-3.5 w-3.5" />
                Print labels
              </Link>
              <button
                type="button"
                onClick={() => setSelected([])}
                className="min-h-[36px] rounded-[10px] border border-[#C9C9C2] bg-white px-3 text-[12px] font-semibold text-[#334155] hover:bg-[#FAFAF8] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Empty / No Match */}
        {visible.length === 0 ? (
          <div className="rounded-[6px] border border-dashed border-[#C9C9C2] bg-[#FAFAF8] p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[5px] bg-white border border-[#E2E2DD] text-[#94A3B8]">
              <Package className="h-6 w-6" />
            </div>
            <p className="text-[15px] font-bold text-[#141517]">
              {data.items.length === 0 ? "Ready for your first item" : "No items match your filters"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#5A5F66]">
              {data.items.length === 0
                ? "Fill the form above to add a product, raw material, or service — it takes less than 30 seconds."
                : "Try another search keyword or reset your filters to see all items."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setChip("all");
                  setCatFilter("");
                }}
                className="mt-4 inline-flex min-h-[38px] items-center rounded-[10px] border border-[#C9C9C2] bg-white px-4 text-[13px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Grid Card View (Desktop + Tablet when toggled) */}
            {view === "grid" && (
              <div className="hidden gap-3.5 sm:grid sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((item) => {
                  const st = stockStatus(item, rules);
                  const ki = kindInfo(item.kind);
                  const dims = obj<Values>(item.dimensions ?? {});
                  const mg = marginInfo(item.purchase_rate, item.sales_rate);
                  return (
                    <div
                      key={item.id}
                      onClick={() => setDetail(item)}
                      className={`group flex cursor-pointer flex-col justify-between rounded-[6px] border bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#93C5FD] ${st.key === "out" ? "border-l-[3px] border-[#F0C9C6] border-l-[#DC2626]" : st.key === "low" ? "border-l-[3px] border-[#E7D1AE] border-l-[#D97706]" : "border-[#E2E2DD]"
                        }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <ItemThumb image={dims.image} name={item.name} sku={item.sku} />
                            <div className="min-w-0">
                              <div className="truncate text-[14px] font-bold text-[#141517] group-hover:text-[#0F4C81]">
                                {item.name}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <CopyChip value={item.sku} label="SKU" />
                                <span
                                  className={`rounded-full border px-2 py-0.2 text-[10px] font-bold ${ki.badge}`}
                                >
                                  {ki.label}
                                </span>
                              </div>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            aria-label={"Select " + item.name}
                            checked={selected.includes(item.id)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleSelect(item.id)}
                            className="h-4 w-4 rounded accent-[#0F4C81] cursor-pointer"
                          />
                        </div>

                        <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-[5px] bg-[#FAFAF8] p-2.5 tabular-nums">
                          <div>
                            <div className="text-[10px] font-bold uppercase text-[#5A5F66]">
                              Stock
                            </div>
                            <div className="text-[14px] font-extrabold text-[#141517]">
                              {item.kind === "service"
                                ? "Service"
                                : `${fmtQty(item.owned_qty)} ${item.unit_symbol ?? ""}`}
                            </div>
                            {item.kind !== "service" && (
                              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E2DD]">
                                <div
                                  className={`h-full rounded-full ${st.barColor}`}
                                  style={{ width: `${st.barPct}%` }}
                                />
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] font-bold uppercase text-[#5A5F66]">
                              Sell / Buy
                            </div>
                            <div className="text-[14px] font-extrabold text-[#141517]">
                              {item.sales_rate ? money(item.sales_rate) : "—"}
                            </div>
                            <div className="text-[11px] font-semibold text-[#5A5F66]">
                              {mg ? (
                                <span className={mg.negative ? "text-[#911C13]" : "text-[#0F4C81]"}>
                                  {mg.pct.toFixed(1)}% margin
                                </span>
                              ) : item.purchase_rate ? (
                                `Buy ${money(item.purchase_rate)}`
                              ) : (
                                "No rate set"
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#EFEFEC] pt-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#4B5057]">
                          <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                        <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <IconBtn title="View details" onClick={() => setDetail(item)}>
                            <Eye className="h-3.5 w-3.5" />
                          </IconBtn>
                          <IconBtn title="Edit item" disabled={!online} onClick={() => openEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </IconBtn>
                          <IconBtn title="Duplicate item" onClick={() => openCreate(item)}>
                            <Copy className="h-3.5 w-3.5" />
                          </IconBtn>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Desktop Table View */}
            <div className={view === "table" ? "hidden overflow-x-auto sm:block" : "hidden"}>
              <table className="w-full min-w-[760px] border-collapse text-left tabular-nums">
                <thead>
                  <tr className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                    <th className="w-10 rounded-l-[10px] py-2.5 pl-3 pr-2">
                      <input
                        type="checkbox"
                        aria-label="Select all visible items"
                        checked={allVisibleSelected}
                        onChange={toggleAll}
                        className="h-4 w-4 rounded accent-[#0F4C81] cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 pr-3">Item</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3">Stock level</th>
                    <th className="py-2.5 pr-3 text-right">Sell / Buy</th>
                    <th className="rounded-r-[10px] py-2.5 pl-3 pr-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2DD]">
                  {visible.map((item) => {
                    const st = stockStatus(item, rules);
                    const ki = kindInfo(item.kind);
                    const dims = obj<Values>(item.dimensions ?? {});
                    const mg = marginInfo(item.purchase_rate, item.sales_rate);
                    const rowAccent =
                      st.key === "out"
                        ? "shadow-[inset_3px_0_0_#DC2626]"
                        : st.key === "low"
                          ? "shadow-[inset_3px_0_0_#D97706]"
                          : "";
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setDetail(item)}
                        className={`group cursor-pointer transition hover:bg-[#FAFAF8] ${rowAccent}`}
                      >
                        <td
                          className="py-3 pl-3 pr-2 align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={"Select " + item.name}
                            checked={selected.includes(item.id)}
                            onChange={() => toggleSelect(item.id)}
                            className="h-4 w-4 rounded accent-[#0F4C81] cursor-pointer"
                          />
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            <ItemThumb image={dims.image} name={item.name} sku={item.sku} size="sm" />
                            <div className="min-w-0">
                              <div className="truncate text-[14px] font-bold text-[#141517] group-hover:text-[#0F4C81]">
                                {item.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                <CopyChip value={item.sku} label="SKU" />
                                <span
                                  className={`rounded-full border px-2 py-0.2 text-[10px] font-bold ${ki.badge}`}
                                >
                                  {ki.label}
                                </span>
                                {item.tracking && item.tracking !== "none" && (
                                  <span className="rounded bg-[#EFEFEC] px-1.5 py-0.2 text-[10px] font-bold uppercase text-[#4B5057]">
                                    {item.tracking}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-[13px]">
                          <div className="font-semibold text-[#22252A]">
                            {item.category_name || "—"}
                          </div>
                          {item.brand_name && (
                            <div className="text-[12px] text-[#5A5F66]">{item.brand_name}</div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          {item.kind !== "service" ? (
                            <div className="w-36 space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[14px] font-extrabold text-[#141517]">
                                  {fmtQty(item.owned_qty)}{" "}
                                  <span className="text-[11px] font-semibold text-[#5A5F66]">
                                    {item.unit_symbol}
                                  </span>
                                </span>
                                <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${st.key === "out" ? "text-[#911C13]" : st.key === "low" ? "text-[#9A5B00]" : "text-[#0F4C81]"}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                                  {st.label}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E2DD]">
                                <div
                                  className={`h-full rounded-full ${st.barColor}`}
                                  style={{ width: `${st.barPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}
                            >
                              Service
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <div className="text-[14px] font-extrabold text-[#141517]">
                            {item.sales_rate ? money(item.sales_rate) : "—"}
                          </div>
                          <div className="text-[11px] font-medium text-[#5A5F66]">
                            Buy {item.purchase_rate ? money(item.purchase_rate) : "—"}
                            {mg && (
                              <span
                                className={`ml-1.5 font-bold ${mg.negative ? "text-[#911C13]" : "text-[#0F4C81]"
                                  }`}
                              >
                                ({mg.pct.toFixed(0)}%)
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="py-3 pl-3 pr-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-0.5">
                            <IconBtn title="View details" onClick={() => setDetail(item)}>
                              <Eye className="h-4 w-4" />
                            </IconBtn>
                            <IconBtn
                              title="Edit item"
                              disabled={!online}
                              onClick={() => openEdit(item)}
                            >
                              <Pencil className="h-4 w-4" />
                            </IconBtn>
                            <IconBtn title="Duplicate item" onClick={() => openCreate(item)}>
                              <Copy className="h-4 w-4" />
                            </IconBtn>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Labelled Cards (<640px) */}
            <div className="grid gap-3 sm:hidden">
              {visible.map((item) => {
                const st = stockStatus(item, rules);
                const ki = kindInfo(item.kind);
                const dims = obj<Values>(item.dimensions ?? {});
                return (
                  <div
                    key={item.id}
                    onClick={() => setDetail(item)}
                    className={`rounded-[15px] border bg-white p-3.5 space-y-2.5 ${st.key === "out" ? "border-l-[3px] border-[#F0C9C6] border-l-[#DC2626]" : st.key === "low" ? "border-l-[3px] border-[#E7D1AE] border-l-[#D97706]" : "border-[#E2E2DD]"
                      }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <ItemThumb image={dims.image} name={item.name} sku={item.sku} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-bold text-[#141517]">
                            {item.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5A5F66]">
                            <span className="font-mono font-bold text-[#334155]">{item.sku}</span>
                            <span>·</span>
                            <span>{ki.label}</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-[10px] bg-[#FAFAF8] px-3 py-2 text-[13px] tabular-nums">
                      <div>
                        <span className="text-[11px] font-bold uppercase text-[#5A5F66]">Stock </span>
                        <strong className="text-[#141517]">
                          {item.kind === "service"
                            ? "—"
                            : `${fmtQty(item.owned_qty)} ${item.unit_symbol ?? ""}`}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase text-[#5A5F66]">Sell </span>
                        <strong className="text-[#141517]">
                          {item.sales_rate ? money(item.sales_rate) : "—"}
                        </strong>
                      </div>
                    </div>
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setDetail(item)}
                        className="min-h-[40px] flex-1 rounded-[10px] border border-[#E2E2DD] bg-[#FAFAF8] text-[13px] font-semibold text-[#22252A] cursor-pointer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        disabled={!online}
                        onClick={() => openEdit(item)}
                        className="min-h-[40px] flex-1 rounded-[10px] border border-[#C5D6E6] bg-[#EEF3F8] text-[13px] font-semibold text-[#0F4C81] disabled:opacity-50 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreate(item)}
                        className="min-h-[40px] rounded-[10px] border border-[#E2E2DD] bg-white px-3 text-[#4B5057] cursor-pointer"
                        aria-label="Duplicate item"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Item Detail Drawer */}
      {detail && (
        <ItemDetailDrawer
          item={detail}
          rules={rules}
          online={online}
          onClose={() => setDetail(undefined)}
          onEdit={() => openEdit(detail)}
          onDuplicate={() => openCreate(detail)}
        />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  iconBg,
  highlight,
  active,
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  iconBg: string;
  highlight?: boolean;
  active?: boolean;
  onClick?: () => void;
}) {
  const baseCls = `flex min-w-0 items-center gap-3 rounded-[6px] border bg-white p-3.5 text-left transition ${active
    ? "border-[#0F4C81] ring-2 ring-[#0F4C81]/15"
    : highlight
      ? "border-[#F0C9C6]"
      : "border-[#E2E2DD]"
    }`;
  const body = (
    <>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] ${iconBg}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[11px] font-bold uppercase tracking-[0.03em] text-[#5A5F66]">
          {label}
        </div>
        <div className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-[#141517] tabular-nums">
          {value}
        </div>
        {sub && <div className="truncate text-[11px] font-medium text-[#5A5F66]">{sub}</div>}
      </div>
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseCls} hover:-translate-y-0.5 hover:border-[#93C5FD] cursor-pointer`}
      >
        {body}
      </button>
    );
  }
  return <div className={baseCls}>{body}</div>;
}

function IconBtn({
  title,
  onClick,
  disabled,
  children,
}: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-[9px] text-[#5A5F66] transition hover:bg-[#EEF3F8] hover:text-[#0F4C81] disabled:opacity-40 cursor-pointer"
    >
      {children}
    </button>
  );
}

type EditorTab = "basics" | "pricing" | "tracking" | "more";

function ItemEditor({
  data,
  send,
  record: r,
  seed,
  onDone,
  onCancel,
}: Props & {
  record?: Row | undefined;
  seed?: Row | undefined;
  onDone: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const { online } = useOfflineSyncState();
  const base = r ?? seed;
  const isEdit = !!r;
  const locked = !!r?.posted;
  const dims = obj<Values>(base?.dimensions ?? {});
  const specs = obj<Values>(base?.specs ?? {});

  const [tab, setTab] = useState<EditorTab>("basics");
  const [name, setName] = useState(
    r ? r.name : seed ? `${seed.name} (Copy)` : "",
  );
  const [kind, setKind] = useState(normalizeKind(base?.kind));
  const [sku, setSku] = useState(
    r ? r.sku : seed ? generateSku(normalizeKind(seed.kind), data.items) : "",
  );
  const [baseUnitId, setBaseUnitId] = useState(base?.base_unit_id || "");
  const [tracking, setTracking] = useState(r?.tracking ?? seed?.tracking ?? "none");
  const [barcode, setBarcode] = useState(r ? r.barcode || "" : "");
  const [imageUrl, setImageUrl] = useState(dims.image || "");
  const [drawingUrl, setDrawingUrl] = useState(dims.drawing || "");
  const [purchaseRate, setPurchaseRate] = useState(base?.purchase_rate || "");
  const [salesRate, setSalesRate] = useState(base?.sales_rate || "");
  const [mrp, setMrp] = useState(base?.mrp || "");
  const [hsnSac, setHsnSac] = useState(base?.hsn_sac || "");
  const [taxRate, setTaxRate] = useState(
    base?.tax_rate ? String(Number(base.tax_rate)) : "18",
  );
  const [category, setCategory] = useState(base?.category_id || "");
  const [brand, setBrand] = useState(base?.brand_id || "");
  const [supplierId, setSupplierId] = useState(base?.preferred_supplier_id || "");
  const [leadDays, setLeadDays] = useState(
    base?.lead_time_days != null ? String(base.lead_time_days) : "",
  );
  const [moq, setMoq] = useState(base?.min_order_qty || "");
  const [description, setDescription] = useState(base?.description || "");
  const [specDraft, setSpecDraft] = useState<Values>(specs);
  const [archive, setArchive] = useState(false);

  const [showUnit, setShowUnit] = useState(false);
  const [showCategory, setShowCategory] = useState(false);
  const [showBrand, setShowBrand] = useState(false);

  const fields = data.attributes?.filter((a) => a.category_id === category) ?? [];
  const suppliers = (data.parties ?? []).filter((p) => p.supplier);
  const mg = marginInfo(purchaseRate, salesRate);
  const isService = kind === "service";
  const ki = kindInfo(kind);
  const unitLabel = data.units.find((u) => u.id === baseUnitId)?.symbol || "unit";
  const categoryName = data.categories.find((c) => c.id === category)?.name;
  const brandName = data.brands.find((b) => b.id === brand)?.name;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      id: r?.id,
      name: name.trim(),
      sku: (sku || generateSku(kind, data.items)).trim(),
      kind,
      tracking: isService ? "none" : tracking,
      baseUnitId: baseUnitId || r?.base_unit_id,
      categoryId: category || null,
      brandId: brand || null,
      barcode: isService ? null : barcode.trim() || null,
      image: imageUrl.trim() || null,
      drawing: drawingUrl.trim() || null,
      description: description.trim() || null,
      hsnSac: hsnSac.trim() || null,
      taxRate: taxRate || null,
      purchaseRate: purchaseRate || null,
      salesRate: salesRate || null,
      mrp: mrp || null,
      active: !archive,
      specs: {
        ...specDraft,
        ...Object.fromEntries(fields.map((a) => [a.key_name, specDraft[a.key_name!] ?? ""])),
      },
    };
    if (!isService) {
      payload.preferredSupplierId = supplierId || null;
      payload.leadTimeDays = leadDays ? Number(leadDays) : null;
      payload.minOrderQty = moq || null;
    }
    attempt(send("masters/items", payload, r?.version).then(onDone));
  }

  const tabs: { id: EditorTab; label: string; filled: boolean; icon: typeof Package }[] = [
    {
      id: "basics",
      label: "Basics",
      filled: Boolean(name.trim() && sku.trim() && baseUnitId),
      icon: Package,
    },
    {
      id: "pricing",
      label: "Pricing & GST",
      filled: Boolean(purchaseRate || salesRate || hsnSac),
      icon: Tag,
    },
    {
      id: "tracking",
      label: isService ? "Media" : "Stock & Barcode",
      filled: Boolean(barcode || imageUrl || (!isService && tracking !== "none")),
      icon: Barcode,
    },
    {
      id: "more",
      label: "Supplier & Notes",
      filled: Boolean(supplierId || leadDays || moq || description),
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-[6px] border border-[#E2E2DD] bg-white p-4 sm:px-5">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-[#141517]">
            {isEdit ? `Edit ${r.name}` : seed ? `Duplicate: ${seed.name}` : "Create new item"}
          </h2>
          <p className="mt-0.5 text-[12px] font-medium text-[#5A5F66]">
            Just fill <b>Basics</b> to save in seconds — add pricing, barcode, or supplier anytime.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {online && !locked && (
            <button
              type="button"
              onClick={() => setShowUnit(true)}
              className="inline-flex min-h-[36px] items-center rounded-[10px] border border-[#E2E2DD] bg-[#FAFAF8] px-3 text-[12px] font-semibold text-[#0F4C81] hover:bg-[#EEF3F8] cursor-pointer"
            >
              + New unit
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close form"
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[#5A5F66] hover:bg-[#EFEFEC] hover:text-[#141517] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Modals */}
      {online && !locked && showUnit && (
        <QuickCreateModal title="Create base unit" onClose={() => setShowUnit(false)}>
          <NewUnit
            send={send}
            onDone={(id) => {
              setBaseUnitId(id);
              setShowUnit(false);
            }}
          />
        </QuickCreateModal>
      )}
      {online && !locked && showCategory && (
        <QuickCreateModal
          title="Create category / sub-category"
          onClose={() => setShowCategory(false)}
        >
          <NewNode
            kind="category"
            parents={data.categories.filter((a) => !a.archived_at)}
            send={send}
            onDone={(id) => {
              setCategory(id);
              setShowCategory(false);
            }}
            onCancel={() => setShowCategory(false)}
          />
        </QuickCreateModal>
      )}
      {online && !locked && showBrand && (
        <QuickCreateModal title="Create brand" onClose={() => setShowBrand(false)}>
          <NewNode
            kind="brand"
            send={send}
            onDone={(id) => {
              setBrand(id);
              setShowBrand(false);
            }}
            onCancel={() => setShowBrand(false)}
          />
        </QuickCreateModal>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-[5px] border border-[#E2E2DD] bg-white p-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12px] font-bold whitespace-nowrap transition cursor-pointer ${active
                ? "bg-[#0F4C81] text-white shadow-sm"
                : "text-[#4B5057] hover:bg-[#FAFAF8] hover:text-[#141517]"
                }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{t.label}</span>
              {t.filled && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#C5D6E6]" : "bg-[#0F4C81]"
                    }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 2-Column Body: Form + Live Preview Card */}
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
        {/* Left: Active Tab Content (all inputs stay mounted via hidden so form submit always validates cleanly) */}
        <div className="min-w-0 space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
          {/* TAB 1: BASICS */}
          <div className={tab === "basics" ? "space-y-4" : "hidden"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-[13px] font-bold text-[#141517]">
                  Item name *
                  <input
                    name="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. MS Steel Rod 12mm, Hydraulic Pump…"
                    className={input}
                  />
                </label>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[#141517]">
                  SKU *
                  <div className="mt-1.5 flex gap-1.5">
                    <input
                      name="sku"
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="e.g. RM-1024"
                      className="h-11 min-w-0 flex-1 rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 font-mono text-[14px] font-semibold text-[#22252A] focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
                    />
                    <button
                      type="button"
                      onClick={() => setSku(generateSku(kind, data.items))}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] px-3 text-[12px] font-bold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Auto
                    </button>
                  </div>
                </label>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[#141517]">
                  Base unit *
                  <select
                    name="baseUnitId"
                    required
                    value={baseUnitId}
                    disabled={locked}
                    onChange={(e) => {
                      if (e.target.value === "__new__") {
                        setShowUnit(true);
                      } else {
                        setBaseUnitId(e.target.value);
                      }
                    }}
                    className={input}
                  >
                    <option value="">Select…</option>
                    {data.units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.symbol || u.name}
                      </option>
                    ))}
                    {online && !locked && <option value="__new__">+ Create new unit</option>}
                  </select>
                </label>
              </div>
            </div>

            {/* Visual Item Type Selector */}
            <div>
              <span className="block text-[13px] font-bold text-[#141517]">Item type *</span>
              <input type="hidden" name="kind" value={kind} />
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {KIND_LIST.map((k) => {
                  const m = kindInfo(k);
                  const Icon = m.icon;
                  const active = kind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={locked}
                      onClick={() => setKind(k)}
                      className={`flex min-h-[42px] items-center gap-1.5 rounded-[11px] border px-2.5 text-left text-[11px] font-bold transition disabled:opacity-50 cursor-pointer ${active
                        ? "border-[#0F4C81] bg-[#EEF3F8] text-[#0F4C81] ring-2 ring-[#0F4C81]/15"
                        : "border-[#E2E2DD] bg-[#FAFAF8] text-[#4B5057] hover:border-[#C9C9C2] hover:bg-white"
                        }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category & Brand */}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-[13px] font-bold text-[#141517]">
                Category
                <select
                  name="categoryId"
                  value={category}
                  onChange={(e) => {
                    if (e.target.value === "__new__") {
                      setShowCategory(true);
                    } else {
                      setCategory(e.target.value);
                    }
                  }}
                  className={input}
                >
                  <option value="">None</option>
                  {data.categories
                    .filter((a) => !a.archived_at || a.id === category)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  {online && !locked && <option value="__new__">+ Create new category</option>}
                </select>
              </label>

              <label className="block text-[13px] font-bold text-[#141517]">
                Brand
                <select
                  name="brandId"
                  value={brand}
                  onChange={(e) => {
                    if (e.target.value === "__new__") {
                      setShowBrand(true);
                    } else {
                      setBrand(e.target.value);
                    }
                  }}
                  className={input}
                >
                  <option value="">None</option>
                  {data.brands
                    .filter((a) => !a.archived_at || a.id === brand)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  {online && !locked && <option value="__new__">+ Create new brand</option>}
                </select>
              </label>
            </div>
          </div>

          {/* TAB 2: PRICING & GST */}
          <div className={tab === "pricing" ? "space-y-4" : "hidden"}>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-[13px] font-bold text-[#141517]">
                Purchase rate (₹)
                <input
                  name="purchaseRate"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={purchaseRate}
                  onChange={(e) => setPurchaseRate(e.target.value)}
                  placeholder="0.00"
                  className={input}
                />
              </label>
              <label className="block text-[13px] font-bold text-[#141517]">
                Selling rate (₹)
                <input
                  name="salesRate"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={salesRate}
                  onChange={(e) => setSalesRate(e.target.value)}
                  placeholder="0.00"
                  className={input}
                />
              </label>
              <label className="block text-[13px] font-bold text-[#141517]">
                MRP (₹)
                <input
                  name="mrp"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  placeholder="0.00"
                  className={input}
                />
              </label>
            </div>

            {mg && (
              <div
                className={`rounded-[13px] border p-3.5 ${mg.negative
                  ? "border-[#F0C9C6] bg-[#FDF2F1]"
                  : "border-[#C5D6E6] bg-[#EEF3F8]"
                  }`}
              >
                <div className="flex items-center justify-between text-[13px] font-bold tabular-nums">
                  <span className={mg.negative ? "text-[#911C13]" : "text-[#0F4C81]"}>
                    {mg.negative ? "Warning: Selling below cost" : "Estimated profit margin"}
                  </span>
                  <span className={mg.negative ? "text-[#911C13]" : "text-[#0F4C81]"}>
                    {mg.negative ? "-" : ""}
                    {money(mg.diff.abs().toString())} ({mg.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/80">
                  <div
                    className={`h-full rounded-full ${mg.negative ? "bg-[#DC2626]" : "bg-[#0F4C81]"}`}
                    style={{ width: `${Math.max(5, Math.min(100, Math.abs(mg.pct.toNumber())))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-[13px] font-bold text-[#141517]">
                HSN / SAC code
                <input
                  name="hsnSac"
                  value={hsnSac}
                  onChange={(e) => setHsnSac(e.target.value)}
                  placeholder="e.g. 7214"
                  className={input}
                />
              </label>
              <div>
                <span className="block text-[13px] font-bold text-[#141517]">GST rate (%)</span>
                <input type="hidden" name="taxRate" value={taxRate} />
                <div className="mt-1.5 flex gap-1.5">
                  {TAX_SLABS.map((slab) => (
                    <button
                      key={slab}
                      type="button"
                      onClick={() => setTaxRate(slab)}
                      className={`h-11 flex-1 rounded-[11px] border text-[13px] font-bold transition cursor-pointer ${taxRate === slab
                        ? "border-[#0F4C81] bg-[#0F4C81] text-white"
                        : "border-[#E2E2DD] bg-[#FAFAF8] text-[#334155] hover:border-[#C9C9C2] hover:bg-white"
                        }`}
                    >
                      {slab}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* TAB 3: STOCK, BARCODE & MEDIA */}
          <div className={tab === "tracking" ? "space-y-4" : "hidden"}>
            {!isService && (
              <div>
                <span className="block text-[13px] font-bold text-[#141517]">
                  How should we track stock?
                </span>
                <input type="hidden" name="tracking" value={tracking} />
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {TRACKING_CARDS.map((tc) => {
                    const active = tracking === tc.value;
                    return (
                      <button
                        key={tc.value}
                        type="button"
                        disabled={locked}
                        onClick={() => setTracking(tc.value)}
                        className={`rounded-[13px] border p-3 text-left transition disabled:opacity-50 cursor-pointer ${active
                          ? "border-[#0F4C81] bg-[#EEF3F8] ring-2 ring-[#0F4C81]/15"
                          : "border-[#E2E2DD] bg-[#FAFAF8] hover:border-[#C9C9C2] hover:bg-white"
                          }`}
                      >
                        <div className={`text-[13px] font-bold ${active ? "text-[#0F4C81]" : "text-[#141517]"}`}>
                          {tc.title}
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium text-[#5A5F66]">
                          {tc.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!isService && (
              <div>
                <label className="block text-[13px] font-bold text-[#141517]">
                  Barcode
                  <div className="mt-1.5 flex gap-1.5">
                    <input
                      name="barcode"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="Scan existing barcode or click Auto"
                      className="h-11 min-w-0 flex-1 rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 font-mono text-[14px] font-semibold text-[#22252A] focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
                    />
                    <button
                      type="button"
                      onClick={() => setBarcode(generateBarcode())}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] px-3 text-[12px] font-bold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Auto
                    </button>
                  </div>
                </label>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-[13px] font-bold text-[#141517]">
                Product photo URL (https)
                <input
                  name="image"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://…"
                  className={input}
                />
              </label>
              <label className="block text-[13px] font-bold text-[#141517]">
                Drawing / PDF URL (https)
                <input
                  name="drawing"
                  type="url"
                  value={drawingUrl}
                  onChange={(e) => setDrawingUrl(e.target.value)}
                  placeholder="https://…"
                  className={input}
                />
              </label>
            </div>
          </div>

          {/* TAB 4: SUPPLIER & NOTES */}
          <div className={tab === "more" ? "space-y-4" : "hidden"}>
            {!isService && (
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-[13px] font-bold text-[#141517] sm:col-span-1">
                  Preferred supplier
                  <select
                    name="preferredSupplierId"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className={input}
                  >
                    <option value="">None</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[13px] font-bold text-[#141517]">
                  Lead time (days)
                  <input
                    name="leadTimeDays"
                    type="number"
                    min="0"
                    step="1"
                    value={leadDays}
                    onChange={(e) => setLeadDays(e.target.value)}
                    placeholder="e.g. 7"
                    className={input}
                  />
                </label>
                <label className="block text-[13px] font-bold text-[#141517]">
                  Min order qty
                  <input
                    name="minOrderQty"
                    type="number"
                    min="0"
                    step="0.001"
                    value={moq}
                    onChange={(e) => setMoq(e.target.value)}
                    placeholder="e.g. 50"
                    className={input}
                  />
                </label>
              </div>
            )}

            <label className="block text-[13px] font-bold text-[#141517]">
              Description / Notes
              <textarea
                name="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Material grade, dimensions, handling notes…"
                className="mt-1.5 block w-full rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 py-2.5 text-[14px] font-medium text-[#22252A] focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
              />
            </label>

            {fields.length > 0 && (
              <div className="space-y-3 border-t border-[#E2E2DD] pt-3">
                <div className="text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                  Category specifications
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {fields.map((a) => (
                    <Field
                      key={a.id}
                      k={"spec-" + a.key_name}
                      label={a.label + (a.unit_hint ? " · " + a.unit_hint : "")}
                      initial={specDraft[a.key_name!]}
                      on={(v) =>
                        setSpecDraft((prev) => ({ ...prev, [a.key_name!]: v }))
                      }
                      optional={!a.required}
                      type={
                        a.data_type === "number"
                          ? "number"
                          : a.data_type === "date"
                            ? "date"
                            : "text"
                      }
                      {...(a.data_type === "select"
                        ? { options: obj<string[]>(a.allowed_values) }
                        : a.data_type === "boolean"
                          ? { options: ["true", "false"] }
                          : {})}
                    />
                  ))}
                </div>
              </div>
            )}

            {r && (
              <div className="border-t border-[#E2E2DD] pt-3">
                <Toggle
                  k="archive"
                  label="Archive after stock and obligations clear"
                  initial={archive}
                  on={setArchive}
                />
              </div>
            )}
          </div>

          {locked && (
            <p className="rounded-[5px] border border-[#E7D1AE] bg-[#FBF5EB] px-3.5 py-2.5 text-[12px] font-semibold text-[#9A5B00]">
              Base unit, type and tracking are locked because this item has stock movements.{" "}
              <Link
                className="font-bold text-[#0F4C81] underline"
                href={"/app/i02-history?q=" + encodeURIComponent(r!.sku)}
              >
                View history
              </Link>
            </p>
          )}
        </div>

        {/* Right: Live Catalog Card Preview */}
        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-3 rounded-[6px] border border-[#E2E2DD] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#5A5F66]">
                Live Preview
              </span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ki.badge}`}>
                {ki.label}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <ItemThumb image={imageUrl} name={name || "Item"} sku={sku} size="md" />
              <div className="min-w-0">
                <div className="truncate text-[14px] font-extrabold text-[#141517]">
                  {name || "Your item name"}
                </div>
                <div className="font-mono text-[11px] font-bold text-[#5A5F66]">
                  {sku || "SKU-AUTO"}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 rounded-[5px] bg-[#FAFAF8] p-3 text-[12px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#5A5F66]">Unit</span>
                <span className="font-bold text-[#141517]">{unitLabel}</span>
              </div>
              {categoryName && (
                <div className="flex justify-between">
                  <span className="text-[#5A5F66]">Category</span>
                  <span className="truncate font-bold text-[#141517]">{categoryName}</span>
                </div>
              )}
              {brandName && (
                <div className="flex justify-between">
                  <span className="text-[#5A5F66]">Brand</span>
                  <span className="truncate font-bold text-[#141517]">{brandName}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E2E2DD] pt-1.5">
                <span className="text-[#5A5F66]">Sell rate</span>
                <span className="font-extrabold text-[#141517]">
                  {salesRate ? money(salesRate) : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A5F66]">GST</span>
                <span className="font-bold text-[#141517]">{taxRate}%</span>
              </div>
              {mg && (
                <div className="flex justify-between">
                  <span className="text-[#5A5F66]">Margin</span>
                  <span className={`font-extrabold ${mg.negative ? "text-[#911C13]" : "text-[#0F4C81]"}`}>
                    {mg.pct.toFixed(1)}%
                  </span>
                </div>
              )}
            </div>

            {!isService && (barcode || sku) && (
              <div className="flex flex-col items-center rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] p-2">
                <Code128Preview value={barcode || sku} />
              </div>
            )}
          </div>
        </aside>

        {/* Sticky Bottom Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E2DD] bg-white px-5 py-3.5 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <Primary disabled={!online && isEdit}>Save item</Primary>
            {onCancel && (
              <button className={button} type="button" onClick={onCancel}>
                Cancel
              </button>
            )}
          </div>
          <div className="hidden items-center gap-4 text-[12px] font-semibold text-[#5A5F66] sm:flex">
            <Link href="/app/m02-rates" className="hover:text-[#0F4C81]">
              Reorder rules →
            </Link>
            <Link href="/app/m06-units" className="hover:text-[#0F4C81]">
              Unit conversions →
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}

function ItemDetailDrawer({
  item,
  rules,
  online,
  onClose,
  onEdit,
  onDuplicate,
}: {
  item: Row;
  rules: Row[];
  online: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
}) {
  const dims = obj<Values>(item.dimensions ?? {});
  const specs = obj<Values>(item.specs ?? {});
  const st = stockStatus(item, rules);
  const ki = kindInfo(item.kind);
  const owned = dec(item.owned_qty);
  const avg = owned.gt(0) ? dec(item.carrying_value).div(owned) : null;
  const mg = marginInfo(item.purchase_rate, item.sales_rate);
  const specEntries = Object.entries(specs).filter(([, v]) => Boolean(String(v || "").trim()));
  const drawing = safeHttps(dims.drawing);

  return (
    <div
      className="animate-ds-fade fixed inset-0 z-[75] flex justify-end bg-[#141517]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-[#E2E2DD] bg-white p-5 shadow-[var(--shadow-popover)] sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E2DD] pb-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <ItemThumb image={dims.image} name={item.name} sku={item.sku} size="lg" />
            <div className="min-w-0">
              <h3 className="truncate text-[19px] font-extrabold tracking-[-0.02em] text-[#141517]">
                {item.name}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <CopyChip value={item.sku} label="SKU" />
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ki.badge}`}>
                  {ki.label}
                </span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                  {st.label}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close details"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[#5A5F66] hover:bg-[#EFEFEC] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Key Metrics */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 tabular-nums">
          <MetricBox
            label="On hand"
            value={
              item.kind === "service"
                ? "Service"
                : `${fmtQty(item.owned_qty)} ${item.unit_symbol ?? ""}`
            }
          />
          <MetricBox
            label="Stock value"
            value={item.kind === "service" ? "—" : money(item.carrying_value)}
          />
          <MetricBox label="Avg cost" value={avg ? money(avg.toString()) : "—"} />
          <MetricBox label="Last purchase" value={item.last_cost ? money(item.last_cost) : "—"} />
          <MetricBox
            label="Purchase rate"
            value={item.purchase_rate ? money(item.purchase_rate) : "—"}
          />
          <MetricBox
            label="Selling rate"
            value={item.sales_rate ? money(item.sales_rate) : "—"}
            hint={mg ? `${mg.pct.toFixed(1)}% margin` : undefined}
            hintBad={mg?.negative}
          />
        </div>

        {/* Barcode Visual Preview */}
        {item.kind !== "service" && (item.barcode || item.sku) && (
          <div className="mt-4 flex flex-col items-center rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-3">
            <Code128Preview value={item.barcode || item.sku} />
            <span className="mt-1 text-[11px] font-semibold text-[#5A5F66]">
              {item.barcode ? "Assigned barcode" : "SKU barcode preview"}
            </span>
          </div>
        )}

        {/* Details */}
        <div className="mt-4 space-y-2 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-4 text-[13px]">
          <DetailRow label="Base unit" value={item.unit_symbol || "—"} />
          <DetailRow
            label="Tracking"
            value={
              item.tracking && item.tracking !== "none" ? item.tracking.toUpperCase() : "Normal"
            }
          />
          <DetailRow label="Category" value={item.category_name || "—"} />
          <DetailRow label="Brand" value={item.brand_name || "—"} />
          <DetailRow
            label="HSN / GST"
            value={
              [item.hsn_sac, item.tax_rate ? `${Number(item.tax_rate)}%` : ""]
                .filter(Boolean)
                .join(" · ") || "—"
            }
          />
          <DetailRow label="MRP" value={item.mrp ? money(item.mrp) : "—"} />
          {item.supplier_name && <DetailRow label="Preferred supplier" value={item.supplier_name} />}
          {item.lead_time_days != null && (
            <DetailRow label="Lead time" value={`${item.lead_time_days} days`} />
          )}
          {item.min_order_qty && (
            <DetailRow label="Min order qty" value={fmtQty(item.min_order_qty)} />
          )}
        </div>

        {item.description && (
          <div className="mt-3 rounded-[5px] border border-[#E2E2DD] bg-white p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
              Notes
            </div>
            <p className="mt-1 whitespace-pre-line text-[13px] text-[#334155]">
              {item.description}
            </p>
          </div>
        )}

        {specEntries.length > 0 && (
          <div className="mt-3 rounded-[5px] border border-[#E2E2DD] bg-white p-3.5">
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
              Specifications
            </div>
            <div className="space-y-1 text-[13px]">
              {specEntries.map(([k, v]) => (
                <DetailRow key={k} label={k} value={String(v)} />
              ))}
            </div>
          </div>
        )}

        {drawing && (
          <a
            href={drawing}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center justify-between rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] px-3.5 py-2.5 text-[13px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0]"
          >
            <span>Open drawing / PDF</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        )}

        {/* Quick Actions */}
        <div className="mt-5 space-y-2 border-t border-[#E2E2DD] pt-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
            Quick Actions
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!online}
              onClick={onEdit}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[11px] bg-[#0F4C81] px-3 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit item
            </button>
            <button
              type="button"
              onClick={onDuplicate}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[11px] border border-[#E2E2DD] bg-white px-3 text-[13px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            {item.kind !== "service" && (
              <>
                <ActionLink href="/app/i03-receipt" icon={<ArrowDownToLine className="h-3.5 w-3.5" />}>
                  Receive stock
                </ActionLink>
                <ActionLink href="/app/i04-issue" icon={<ArrowUpFromLine className="h-3.5 w-3.5" />}>
                  Issue stock
                </ActionLink>
                <ActionLink
                  href={"/app/i02-history?q=" + encodeURIComponent(item.sku)}
                  icon={<History className="h-3.5 w-3.5" />}
                >
                  History
                </ActionLink>
                <ActionLink href="/app/i10-labels" icon={<Printer className="h-3.5 w-3.5" />}>
                  Print label
                </ActionLink>
              </>
            )}
            <ActionLink href="/app/m02-rates" icon={<Tag className="h-3.5 w-3.5" />}>
              Rates &amp; reorder
            </ActionLink>
            <ActionLink href="/app/m06-units" icon={<Ruler className="h-3.5 w-3.5" />}>
              Unit conversions
            </ActionLink>
          </div>
        </div>
      </aside>
    </div>
  );
}

function MetricBox({
  label,
  value,
  hint,
  hintBad,
}: {
  label: string;
  value: string;
  hint?: string | undefined;
  hintBad?: boolean | undefined;
}) {
  return (
    <div className="rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-3">
      <div className="text-[11px] font-bold uppercase tracking-[0.03em] text-[#5A5F66]">
        {label}
      </div>
      <div className="mt-0.5 truncate text-[15px] font-extrabold text-[#141517]">{value}</div>
      {hint && (
        <div
          className={`mt-0.5 text-[11px] font-bold ${hintBad ? "text-[#911C13]" : "text-[#0F4C81]"
            }`}
        >
          {hint}
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-[#5A5F66]">{label}</span>
      <span className="break-words text-right font-semibold text-[#141517]">{value}</span>
    </div>
  );
}

function ActionLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[11px] border border-[#E2E2DD] bg-[#FAFAF8] px-3 text-[12px] font-semibold text-[#22252A] hover:border-[#C5D6E6] hover:bg-[#EEF3F8] hover:text-[#0F4C81]"
    >
      {icon}
      {children}
    </Link>
  );
}
