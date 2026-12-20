"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; supplier?: boolean }
interface Order { doc_id: string; number: string; processor_name: string; item_name: string; operation_name: string; sent_qty: string; pending_qty: string; state: string }

export default function JobWorkOutwardPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [processors, setProcessors] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [processorPartyId, setProcessorPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("500");
  const [operationName, setOperationName] = useState("CNC Turning / Plating");
  const [processingRate] = useState("15");

  const load = useCallback(async () => {
    const [jr, br] = await Promise.all([fetch("/api/v1/jobwork"), fetch("/api/v1/meta/bootstrap")]);
    const jj = (await jr.json()) as { orders?: Order[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setOrders(jj.orders ?? []);
    const s = (bj.parties ?? []).filter((p) => p.supplier);
    setProcessors(s);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (s[0] && !processorPartyId) setProcessorPartyId(s[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [processorPartyId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/jobwork", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send", processorPartyId, warehouseId, itemId, qty, operationName, processingRate }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Challan failed", j.message); return; }
    toast.success("Outward challan issued", j.number);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="J01" title="Job work outward challan" subtitle="Move company-owned material into vendor custody while preserving ownership value." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <select required value={processorPartyId} onChange={(e) => setProcessorPartyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{processors.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input required value={operationName} onChange={(e) => setOperationName(e.target.value)} placeholder="Process" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" disabled={!processorPartyId || !itemId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Issue challan</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Challan</th><th className="px-4 py-2.5">Processor</th><th className="px-4 py-2.5">Material</th><th className="px-4 py-2.5 text-right">Sent</th><th className="px-4 py-2.5 text-right">Pending</th><th className="px-4 py-2.5">State</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {orders.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[#526579]">No outward challans issued yet.</td></tr> : orders.map((o) => (
              <tr key={o.doc_id}><td className="px-4 py-2.5 font-mono text-[12px]">{o.number}</td><td className="px-4 py-2.5">{o.processor_name}</td><td className="px-4 py-2.5 font-medium">{o.item_name}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(o.sent_qty)}</td><td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatQtyDisplay(o.pending_qty)}</td><td className="px-4 py-2.5"><StatusPill tone={o.state === "closed" ? "success" : "warning"}>{o.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
