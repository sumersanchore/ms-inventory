"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";

interface ItemRow {
  id: string;
  sku: string;
  name: string;
  kind: string;
  tracking: string;
  unit_symbol: string;
  category_name: string | null;
  brand_name: string | null;
  hsn_sac: string | null;
  tax_rate: string | null;
  purchase_rate: string | null;
  sales_rate: string | null;
  owned_qty: string;
  carrying_value: string;
  barcode: string | null;
}

interface Option { id: string; name?: string; symbol?: string }

export default function ItemsPage() {
  const toast = useToast();
  const { online } = useOfflineSyncState();
  const [rows, setRows] = useState<ItemRow[]>([]);
  const [units, setUnits] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("raw_material");
  const [baseUnitId, setBaseUnitId] = useState("");
  const [tracking, setTracking] = useState("none");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [hsnSac, setHsnSac] = useState("");
  const [taxRate, setTaxRate] = useState("18");
  const [purchaseRate, setPurchaseRate] = useState("");
  const [salesRate, setSalesRate] = useState("");
  const [barcode, setBarcode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [itemsRes, metaRes] = await Promise.all([
        fetch("/api/v1/masters/items"),
        fetch("/api/v1/meta/bootstrap"),
      ]);
      const itemsJson = (await itemsRes.json()) as { ok?: boolean; items?: ItemRow[]; message?: string };
      const metaJson = (await metaRes.json()) as { units?: Option[]; categories?: Option[]; brands?: Option[] };
      if (!itemsRes.ok || !itemsJson.ok) {
        setError(itemsJson.message ?? "Unable to load items.");
        return;
      }
      setRows(itemsJson.items ?? []);
      setUnits(metaJson.units ?? []);
      setCategories(metaJson.categories ?? []);
      setBrands(metaJson.brands ?? []);
      if (metaJson.units?.[0] && !baseUnitId) setBaseUnitId(metaJson.units[0].id);
    } catch {
      setError("Network error while loading items.");
    } finally {
      setLoading(false);
    }
  }, [baseUnitId]);

  useScheduledLoad(load);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!online) {
      toast.warning("Reconnect to save. Offline storage is unavailable.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/v1/masters/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          sku,
          name,
          kind,
          baseUnitId,
          tracking,
          categoryId: categoryId || null,
          brandId: brandId || null,
          hsnSac: hsnSac || undefined,
          taxRate: Number(taxRate),
          purchaseRate: purchaseRate || undefined,
          salesRate: salesRate || undefined,
          barcode: barcode || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        toast.error("Could not save item", json.message ?? "Check SKU and required fields.");
        return;
      }
      toast.success("Item created", `${sku} · ${name}`);
      setSku("");
      setName("");
      setBarcode("");
      setPurchaseRate("");
      setSalesRate("");
      setDrawerOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnDef<ItemRow>[] = [
    {
      key: "name",
      header: "Item / SKU",
      sortable: true,
      sortValue: (r) => r.name,
      csvValue: (r) => `${r.sku} - ${r.name}`,
      render: (r) => (
        <div>
          <p className="font-medium text-[#172B40]">{r.name}</p>
          <p className="font-mono text-[11px] text-[#526579]">{r.sku}{r.barcode ? ` · ${r.barcode}` : ""}</p>
        </div>
      ),
    },
    {
      key: "kind",
      header: "Type",
      csvValue: (r) => r.kind,
      render: (r) => <StatusPill tone="neutral">{r.kind.replaceAll("_", " ")}</StatusPill>,
    },
    {
      key: "tracking",
      header: "Tracking",
      csvValue: (r) => r.tracking,
      render: (r) => <StatusPill tone={r.tracking === "none" ? "neutral" : "primary"}>{r.tracking}</StatusPill>,
      hideOnMobile: true,
    },
    {
      key: "owned",
      header: "On Hand",
      align: "right",
      sortable: true,
      sortValue: (r) => Number(r.owned_qty),
      csvValue: (r) => r.owned_qty,
      render: (r) => `${formatQtyDisplay(r.owned_qty)} ${r.unit_symbol}`,
    },
    {
      key: "value",
      header: "Carrying Value",
      align: "right",
      sortable: true,
      sortValue: (r) => Number(r.carrying_value),
      csvValue: (r) => r.carrying_value,
      render: (r) => formatInr(r.carrying_value),
    },
    {
      key: "rates",
      header: "Buy / Sell",
      align: "right",
      hideOnMobile: true,
      csvValue: (r) => `${r.purchase_rate ?? ""}/${r.sales_rate ?? ""}`,
      render: (r) => (
        <span className="text-[12px] text-[#526579]">
          {r.purchase_rate ? formatInr(r.purchase_rate) : "—"} / {r.sales_rate ? formatInr(r.sales_rate) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) => (
        <Link href={`/app/i01-balances?q=${encodeURIComponent(r.sku)}`} className="text-[12px] font-medium text-[#0859B6] hover:underline">
          Stock
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="M01"
        title="Item master"
        subtitle="Manage SKUs, raw materials, finished goods, consumables, spares, and tracking modes."
        offlineMode="Queue"
        actions={
          <>
            <Link href="/app/m03-variants" className="inline-flex h-9 items-center rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px] font-medium text-[#172B40]">
              Variants
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white hover:bg-[#064B9A]"
            >
              <Plus className="h-4 w-4" />
              New item
            </button>
          </>
        }
      />

      <DataTable
        rows={rows}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={() => void load()}
        searchPlaceholder="Search SKU, name, barcode..."
        exportName="ms-inventory-items"
        emptyTitle="No items created yet"
        emptyDescription="Add your first SKU with a base unit, or import a spreadsheet via M11."
        emptyAction={
          <button type="button" onClick={() => setDrawerOpen(true)} className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">
            Create first item
          </button>
        }
      />

      {drawerOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end bg-[#14263D]/35" onClick={() => setDrawerOpen(false)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
            <div className="flex h-[60px] items-center justify-between border-b border-[#E1E7EF] px-5">
              <h2 className="text-[16px] font-semibold">New item (M01)</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} className="rounded p-1.5 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium">SKU *</label>
                  <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="MS-ROD-16" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Barcode</label>
                  <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Optional" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium">Item name *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="MS Bright Rod 16mm" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Item type</label>
                  <select value={kind} onChange={(e) => setKind(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                    <option value="raw_material">Raw Material</option>
                    <option value="finished_good">Finished Good</option>
                    <option value="semi_finished">Semi-Finished</option>
                    <option value="consumable">Consumable</option>
                    <option value="spare">Spare Part</option>
                    <option value="tool">Tool / Asset</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Base unit *</label>
                  <select required value={baseUnitId} onChange={(e) => setBaseUnitId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                    {units.map((u) => <option key={u.id} value={u.id}>{u.symbol}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Tracking mode</label>
                  <select value={tracking} onChange={(e) => setTracking(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                    <option value="none">Untracked</option>
                    <option value="lot">Batch / Lot</option>
                    <option value="serial">Serialized (0 dp unit)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">HSN / SAC</label>
                  <input value={hsnSac} onChange={(e) => setHsnSac(e.target.value)} placeholder="7214" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Category</label>
                  <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                    <option value="">None</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Brand</label>
                  <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                    <option value="">None</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Purchase rate (₹)</label>
                  <input type="number" step="0.01" min="0" value={purchaseRate} onChange={(e) => setPurchaseRate(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Sales rate (₹)</label>
                  <input type="number" step="0.01" min="0" value={salesRate} onChange={(e) => setSalesRate(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">GST rate (%)</label>
                  <select value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                    {["0", "5", "12", "18", "28"].map((r) => <option key={r} value={r}>{r}%</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E1E7EF] p-4">
              <button type="button" onClick={() => setDrawerOpen(false)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-4 text-[13px]">Cancel</button>
              <button type="submit" disabled={busy} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white disabled:opacity-50">
                {busy ? "Saving..." : online ? "Save item" : "Save on device"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
