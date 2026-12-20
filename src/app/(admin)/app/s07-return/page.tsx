"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; customer?: boolean }
interface Doc { id: string; kind: string; number: string; business_date: string; party_name: string | null; total_qty: string }

export default function SalesReturnPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("100");
  const [reason, setReason] = useState("Customer return pending inspection");

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([fetch("/api/v1/sales"), fetch("/api/v1/meta/bootstrap")]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "sales_return"));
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
      body: JSON.stringify({ action: "return_receive", partyId, warehouseId, itemId, qty, rate, reason }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Sales return failed", j.message); return; }
    toast.success("Received to Inspection Hold", j.number);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="S07" title="Sales return" subtitle="All customer returns arrive in Inspection Hold before restocking to Sellable." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Unit cost" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" disabled={!partyId || !itemId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Receive to hold</button>
        <input required value={reason} onChange={(e) => setReason(e.target.value)} className="sm:col-span-2 lg:col-span-6 h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Return</th><th className="px-4 py-2.5">Customer</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Qty</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {docs.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No sales returns yet.</td></tr> : docs.map((d) => (
              <tr key={d.id}><td className="px-4 py-2.5 font-mono text-[12px]">{d.number}</td><td className="px-4 py-2.5">{d.party_name}</td><td className="px-4 py-2.5">{d.business_date}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(d.total_qty)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
