"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; sku?: string; supplier?: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; external_ref: string | null; total_qty: string; total_amount: string }

export default function GoodsReceiptPage() {
  const toast = useToast();
  const [grns, setGrns] = useState<Doc[]>([]);
  const [pos, setPos] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [poDocId, setPoDocId] = useState("");
  const [externalRef, setExternalRef] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("60");
  const [rate, setRate] = useState("10");
  const [sendToHold, setSendToHold] = useState(true);
  const [trackingCode, setTrackingCode] = useState("");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/purchases"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setGrns((pj.documents ?? []).filter((d) => d.kind === "grn"));
    setPos((pj.documents ?? []).filter((d) => d.kind === "purchase_order" && d.state !== "closed"));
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
      body: JSON.stringify({
        action: "grn_receive",
        partyId,
        warehouseId,
        poDocId: poDocId || null,
        externalRef: externalRef || undefined,
        sendToHold,
        lines: [{ itemId, qty, rate, ...(trackingCode ? { trackingCode } : {}) }],
      }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("GRN failed", j.message); return; }
    toast.success("GRN posted", `${j.number}${sendToHold ? " → Inspection Hold" : " → Sellable"}`);
    setExternalRef("");
    setTrackingCode("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="P02" title="Goods receipt (GRN)" subtitle="Receive supplier deliveries into Sellable or Inspection Hold with duplicate challan prevention." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-4">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Supplier...</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select value={poDocId} onChange={(e) => setPoDocId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Direct GRN (no PO)</option>
          {pos.map((p) => <option key={p.id} value={p.id}>{p.number} · {p.party_name}</option>)}
        </select>
        <input value={externalRef} onChange={(e) => setExternalRef(e.target.value)} placeholder="Supplier challan / DC no." className="ds-control text-[14px]" />
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">
          {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
        </select>
        <input required type="number" step="0.000001" min="0.000001" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty received" className="ds-control text-[14px] tabular-nums" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Unit cost (₹)" className="ds-control text-[14px] tabular-nums" />
        <input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="Lot / serial (optional)" className="ds-control font-mono text-[14px]" />
        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="flex min-h-[44px] items-center gap-2.5 text-[14px] font-medium text-[#1E293B] cursor-pointer"><input type="checkbox" checked={sendToHold} onChange={(e) => setSendToHold(e.target.checked)} /> Route to Inspection Hold first (P03)</label>
          <button type="submit" disabled={!partyId || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Post GRN</button>
        </div>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr><th className="px-5 py-3.5">GRN</th><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5">Ref</th><th className="px-5 py-3.5 text-right">Qty</th><th className="px-5 py-3.5 text-right">Value</th><th className="px-5 py-3.5">State</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {grns.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No goods receipts posted yet.</td></tr> : grns.map((g) => (
              <tr key={g.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px] font-medium">{g.number}</td><td className="px-5 py-3.5">{g.party_name}</td><td className="px-5 py-3.5">{g.external_ref ?? "—"}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(g.total_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(g.total_amount)}</td><td className="px-5 py-3.5"><StatusPill tone="success">{g.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
