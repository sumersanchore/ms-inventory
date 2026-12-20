"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; sku?: string; supplier?: boolean }
interface Doc { id: string; kind: string; number: string; business_date: string; party_name: string | null; total_qty: string }

export default function PurchaseReturnPage() {
  const toast = useToast();
  const [returns, setReturns] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [sourceBucket, setSourceBucket] = useState<"hold" | "sellable">("hold");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("5");
  const [rate, setRate] = useState("10");
  const [reason, setReason] = useState("Quality rejection return");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/purchases"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setReturns((pj.documents ?? []).filter((d) => d.kind === "purchase_return"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "return_post", partyId, warehouseId, sourceBucket, itemId, qty, rate, reason }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Return failed", j.message); return; }
    toast.success("Purchase return posted", j.number);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="P05" title="Purchase return" subtitle="Return rejected or excess goods from Inspection Hold or Sellable stock." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-4">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select value={sourceBucket} onChange={(e) => setSourceBucket(e.target.value as "hold" | "sellable")} className="ds-control text-[14px]"><option value="hold">From Hold</option><option value="sellable">From Sellable</option></select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="ds-control text-[14px]" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="ds-control text-[14px]" />
        <input required value={reason} onChange={(e) => setReason(e.target.value)} className="ds-control text-[14px]" />
        <button type="submit" disabled={!partyId || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Post return</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Return No</th><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Qty</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {returns.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No purchase returns recorded yet.</td></tr> : returns.map((r) => (
              <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{r.number}</td><td className="px-5 py-3.5">{r.party_name}</td><td className="px-5 py-3.5">{r.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(r.total_qty)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
