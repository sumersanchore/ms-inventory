"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Item { id: string; sku: string; name: string; purchase_rate: string | null; sales_rate: string | null; hsn_sac: string | null; tax_rate: string | null; preferred_supplier_id: string | null }
interface Opt { id: string; name: string }
interface Rule { id: string; item_id: string; sku: string; item_name: string; warehouse_name: string; reorder_level: string; target_level: string; safety_stock: string }

export default function ItemRatesPage() {
  const toast = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [itemId, setItemId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [purchaseRate, setPurchaseRate] = useState("");
  const [salesRate, setSalesRate] = useState("");
  const [taxRate, setTaxRate] = useState("18");
  const [hsnSac, setHsnSac] = useState("");
  const [preferredSupplierId, setPreferredSupplierId] = useState("");
  const [reorderLevel, setReorderLevel] = useState("");
  const [targetLevel, setTargetLevel] = useState("");
  const [safetyStock, setSafetyStock] = useState("0");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [ir, br] = await Promise.all([fetch("/api/v1/masters/items"), fetch("/api/v1/meta/bootstrap")]);
    const ij = (await ir.json()) as { items?: Item[]; reorderRules?: Rule[] };
    const bj = (await br.json()) as { warehouses?: Opt[]; parties?: (Opt & { supplier: boolean })[] };
    setItems(ij.items ?? []);
    setRules(ij.reorderRules ?? []);
    setWarehouses(bj.warehouses ?? []);
    setSuppliers((bj.parties ?? []).filter((p) => p.supplier));
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (ij.items?.[0] && !itemId) setItemId(ij.items[0].id);
  }, [itemId, warehouseId]);

  useScheduledLoad(load);

  const loadSelectedRates = useCallback(() => {
    const it = items.find((i) => i.id === itemId);
    if (it) {
      setPurchaseRate(it.purchase_rate ?? "");
      setSalesRate(it.sales_rate ?? "");
      setTaxRate(it.tax_rate ?? "18");
      setHsnSac(it.hsn_sac ?? "");
      setPreferredSupplierId(it.preferred_supplier_id ?? "");
    }
  }, [itemId, items]);
  useScheduledLoad(loadSelectedRates);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/masters/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rates",
          itemId,
          purchaseRate: purchaseRate || null,
          salesRate: salesRate || null,
          taxRate: Number(taxRate),
          hsnSac: hsnSac || null,
          preferredSupplierId: preferredSupplierId || null,
          warehouseId: warehouseId || undefined,
          reorderLevel: reorderLevel || undefined,
          targetLevel: targetLevel || undefined,
          safetyStock: safetyStock || undefined,
        }),
      });
      if (!res.ok) { toast.error("Failed to update rates"); return; }
      toast.success("Rates & reorder rule saved");
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M02" title="Item purchasing & pricing" subtitle="Set default buy/sell rates, tax rate, preferred supplier, and warehouse reorder triggers." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-[13px] font-medium">Item *</label>
          <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Warehouse for reorder</label>
          <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Purchase rate (₹)</label>
          <input type="number" step="0.01" value={purchaseRate} onChange={(e) => setPurchaseRate(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Sales rate (₹)</label>
          <input type="number" step="0.01" value={salesRate} onChange={(e) => setSalesRate(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Tax rate (%)</label>
          <input type="number" step="0.01" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">HSN / SAC</label>
          <input value={hsnSac} onChange={(e) => setHsnSac(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Preferred supplier</label>
          <select value={preferredSupplierId} onChange={(e) => setPreferredSupplierId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            <option value="">None</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Reorder level</label>
          <input type="number" step="0.01" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} placeholder="50" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Target level</label>
          <input type="number" step="0.01" value={targetLevel} onChange={(e) => setTargetLevel(e.target.value)} placeholder="200" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Safety stock</label>
          <input type="number" step="0.01" value={safetyStock} onChange={(e) => setSafetyStock(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={busy || !itemId} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white disabled:opacity-50">
            {busy ? "Saving..." : "Save rates"}
          </button>
        </div>
      </form>

      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr>
              <th className="px-4 py-2.5">Item</th>
              <th className="px-4 py-2.5">Warehouse</th>
              <th className="px-4 py-2.5 text-right">Reorder</th>
              <th className="px-4 py-2.5 text-right">Target</th>
              <th className="px-4 py-2.5 text-right">Safety</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rules.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No reorder rules configured yet.</td></tr>
            ) : rules.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 font-medium">{r.item_name} <span className="font-mono text-[11px] text-[#526579]">{r.sku}</span></td>
                <td className="px-4 py-2.5">{r.warehouse_name}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.reorder_level}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.target_level}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.safety_stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr>
              <th className="px-4 py-2.5">Item</th>
              <th className="px-4 py-2.5 text-right">Purchase Rate</th>
              <th className="px-4 py-2.5 text-right">Sales Rate</th>
              <th className="px-4 py-2.5 text-right">Tax %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {items.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-2.5 font-medium">{i.name}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{i.purchase_rate ? formatInr(i.purchase_rate) : "—"}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{i.sales_rate ? formatInr(i.sales_rate) : "—"}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{i.tax_rate ?? "18"}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
