"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; customer?: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; total_qty: string; total_amount: string }

export default function SalesOrderPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("10");
  const [rate, setRate] = useState("100");
  const [reserveStock, setReserveStock] = useState(true);

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([fetch("/api/v1/sales"), fetch("/api/v1/meta/bootstrap")]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "sale_order"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "order_confirm", partyId, warehouseId, reserveStock, lines: [{ itemId, qty, rate, taxRate: 18 }] }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; reservedQty?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Order failed", j.message); return; }
    toast.success("Sales order confirmed", `${j.number} · Reserved ${j.reservedQty ?? 0}`);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="S02" title="Sales orders" subtitle="Confirm orders and atomically reserve available warehouse stock without double-deducting." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="ds-control text-[14px]" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="ds-control text-[14px]" />
        <div className="sm:col-span-2 lg:col-span-5 flex items-center justify-between pt-1">
          <label className="flex min-h-[44px] items-center gap-2.5 text-[14px] font-medium text-[#1E293B] cursor-pointer"><input type="checkbox" checked={reserveStock} onChange={(e) => setReserveStock(e.target.checked)} /> Reserve available stock immediately</label>
          <button type="submit" disabled={!partyId || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Confirm order</button>
        </div>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">SO</th><th className="px-5 py-3.5">Customer</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Qty</th><th className="px-5 py-3.5 text-right">Total</th><th className="px-5 py-3.5">State</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {docs.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No sales orders yet.</td></tr> : docs.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{d.number}</td><td className="px-5 py-3.5">{d.party_name}</td><td className="px-5 py-3.5">{d.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(d.total_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(d.total_amount)}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{d.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
