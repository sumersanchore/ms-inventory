"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Run { id: string; order_number: string; output_name: string; state: string; wip_balance: string }
interface Opt { id: string; name: string }

export default function WorkOutputCostingPage() {
  const toast = useToast();
  const [runs, setRuns] = useState<Run[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [runId, setRunId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [producedQty, setProducedQty] = useState("2");
  const [labourCost, setLabourCost] = useState("100");
  const [overheadCost, setOverheadCost] = useState("0");
  const [scrapRecovery, setScrapRecovery] = useState("20");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/production"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { runs?: Run[] };
    const bj = (await br.json()) as { warehouses?: Opt[] };
    const open = (pj.runs ?? []).filter((r) => r.state !== "closed");
    setRuns(open);
    setWarehouses(bj.warehouses ?? []);
    if (open[0] && !runId) setRunId(open[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
  }, [runId, warehouseId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "output_cost", runId, warehouseId, producedQty, labourCost, overheadCost, scrapRecovery }) });
    const j = (await res.json()) as { ok?: boolean; unitCost?: string; totalRunCost?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Output posting failed", j.message); return; }
    toast.success("Finished goods posted", `Unit cost ${formatInr(j.unitCost)} · Total ${formatInr(j.totalRunCost)}`);
    void load();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader screenId="W05" title="Output & actual costing" subtitle="Allocate WIP + labour + overhead − scrap recovery directly into finished goods valuation." offlineMode="Mixed" />
      <form onSubmit={submit} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2">
        <select required value={runId} onChange={(e) => setRunId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{runs.map((r) => <option key={r.id} value={r.id}>{r.order_number} (WIP {formatInr(r.wip_balance)})</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <div><label className="block text-[13px] font-medium">Produced qty *</label><input required type="number" step="0.01" min="0.01" value={producedQty} onChange={(e) => setProducedQty(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Labour cost (₹)</label><input type="number" step="0.01" min="0" value={labourCost} onChange={(e) => setLabourCost(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Overhead cost (₹)</label><input type="number" step="0.01" min="0" value={overheadCost} onChange={(e) => setOverheadCost(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Scrap recovery (₹)</label><input type="number" step="0.01" min="0" value={scrapRecovery} onChange={(e) => setScrapRecovery(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div className="sm:col-span-2 flex justify-end"><button type="submit" disabled={!runId} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">Post output</button></div>
      </form>
    </div>
  );
}
