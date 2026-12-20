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
    <div className="space-y-5">
      <PageHeader screenId="S02" title="Sales orders" subtitle="Confirm orders and atomically reserve available warehouse stock without double-deducting." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <div className="sm:col-span-2 lg:col-span-5 flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={reserveStock} onChange={(e) => setReserveStock(e.target.checked)} /> Reserve available stock immediately</label>
          <button type="submit" disabled={!partyId || !itemId} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">Confirm order</button>
        </div>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">SO</th><th className="px-4 py-2.5">Customer</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Qty</th><th className="px-4 py-2.5 text-right">Total</th><th className="px-4 py-2.5">State</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {docs.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[#526579]">No sales orders yet.</td></tr> : docs.map((d) => (
              <tr key={d.id}><td className="px-4 py-2.5 font-mono text-[12px]">{d.number}</td><td className="px-4 py-2.5">{d.party_name}</td><td className="px-4 py-2.5">{d.business_date}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(d.total_qty)}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatInr(d.total_amount)}</td><td className="px-4 py-2.5"><StatusPill tone="primary">{d.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
