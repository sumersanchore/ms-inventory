"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Order { doc_id: string; number: string; processor_name: string; item_name: string; pending_qty: string; state: string }
interface Opt { id: string; name: string }

export default function JobWorkInwardPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [outwardDocId, setOutwardDocId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [processedEq, setProcessedEq] = useState("450");
  const [unused, setUnused] = useState("0");
  const [scrap, setScrap] = useState("30");
  const [loss, setLoss] = useState("10");

  const load = useCallback(async () => {
    const [jr, br] = await Promise.all([fetch("/api/v1/jobwork"), fetch("/api/v1/meta/bootstrap")]);
    const jj = (await jr.json()) as { orders?: Order[] };
    const bj = (await br.json()) as { warehouses?: Opt[] };
    const open = (jj.orders ?? []).filter((o) => o.state !== "closed");
    setOrders(open);
    setWarehouses(bj.warehouses ?? []);
    if (open[0] && !outwardDocId) setOutwardDocId(open[0].doc_id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
  }, [outwardDocId, warehouseId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/jobwork", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "receive", outwardDocId, warehouseId, processedEq, unused, scrap, loss }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Inward failed", j.message); return; }
    toast.success("Inward material reconciled", j.number);
    void load();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader screenId="J02" title="Job work inward receipt" subtitle="Account for processed output equivalents, unused returns, scrap, and approved loss separately." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2">
        <select required value={outwardDocId} onChange={(e) => setOutwardDocId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{orders.map((o) => <option key={o.doc_id} value={o.doc_id}>{o.number} · {o.processor_name} (Pending {formatQtyDisplay(o.pending_qty)})</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <div><label className="block text-[13px] font-medium">Processed input equiv.</label><input type="number" step="0.01" min="0" value={processedEq} onChange={(e) => setProcessedEq(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Unused returned</label><input type="number" step="0.01" min="0" value={unused} onChange={(e) => setUnused(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Scrap</label><input type="number" step="0.01" min="0" value={scrap} onChange={(e) => setScrap(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Process loss</label><input type="number" step="0.01" min="0" value={loss} onChange={(e) => setLoss(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div className="sm:col-span-2 flex justify-end"><button type="submit" disabled={!outwardDocId} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">Receive material</button></div>
      </form>
    </div>
  );
}
