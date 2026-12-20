"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; order_number?: string; output_name?: string; state?: string }
interface Mat { id: string; item_name: string; sku: string; issued_qty: string; returned_qty: string; consumed_qty: string }

export default function WorkIssuePage() {
  const toast = useToast();
  const [runs, setRuns] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [mats, setMats] = useState<Mat[]>([]);
  const [action, setAction] = useState<"issue_material" | "return_material">("issue_material");
  const [runId, setRunId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("12");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/production"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { runs?: Opt[]; materials?: Mat[] };
    const bj = (await br.json()) as { warehouses?: Opt[]; items?: Opt[] };
    const open = (pj.runs ?? []).filter((r) => r.state !== "closed");
    setRuns(open);
    setMats(pj.materials ?? []);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (open[0] && !runId) setRunId(open[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [runId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, runId, warehouseId, itemId, qty }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Job movement failed", j.message); return; }
    toast.success(action === "issue_material" ? "Issued to job custody" : "Unused material returned", j.number);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="W03" title="Material issue to job" subtitle="Move raw materials into job custody or return unused stock back to warehouse." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <select value={action} onChange={(e) => setAction(e.target.value as typeof action)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="issue_material">Issue to job</option><option value="return_material">Return unused</option></select>
        <select required value={runId} onChange={(e) => setRunId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{runs.map((r) => <option key={r.id} value={r.id}>{r.order_number} · {r.output_name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" disabled={!runId || !itemId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Submit</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Material</th><th className="px-4 py-2.5 text-right">Issued</th><th className="px-4 py-2.5 text-right">Returned</th><th className="px-4 py-2.5 text-right">Consumed</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {mats.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No job custody materials yet.</td></tr> : mats.map((m) => (
              <tr key={m.id}><td className="px-4 py-2.5 font-medium">{m.item_name}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(m.issued_qty)}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(m.returned_qty)}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(m.consumed_qty)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
