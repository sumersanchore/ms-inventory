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
    <div className="space-y-6">
      <PageHeader screenId="W03" title="Material issue to job" subtitle="Move raw materials into job custody or return unused stock back to warehouse." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select value={action} onChange={(e) => setAction(e.target.value as typeof action)} className="ds-control text-[14px]"><option value="issue_material">Issue to job</option><option value="return_material">Return unused</option></select>
        <select required value={runId} onChange={(e) => setRunId(e.target.value)} className="ds-control text-[14px]">{runs.map((r) => <option key={r.id} value={r.id}>{r.order_number} · {r.output_name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} className="ds-control text-[14px]" />
        <button type="submit" disabled={!runId || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Submit</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Material</th><th className="px-5 py-3.5 text-right">Issued</th><th className="px-5 py-3.5 text-right">Returned</th><th className="px-5 py-3.5 text-right">Consumed</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {mats.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No job custody materials yet.</td></tr> : mats.map((m) => (
              <tr key={m.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-medium">{m.item_name}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(m.issued_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(m.returned_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(m.consumed_qty)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
