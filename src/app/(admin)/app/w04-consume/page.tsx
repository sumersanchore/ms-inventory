"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { SectionTabBar, WORK_ORDER_TABS } from "@/components/ui/section-tab-bar";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; order_number?: string; output_name?: string; state?: string }

export default function WorkConsumePage() {
  const toast = useToast();
  const [runs, setRuns] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [runId, setRunId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/production"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { runs?: Opt[] };
    const bj = (await br.json()) as { items?: Opt[] };
    const open = (pj.runs ?? []).filter((r) => r.state !== "closed");
    setRuns(open);
    setItems(bj.items ?? []);
    if (open[0] && !runId) setRunId(open[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [runId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "consume", runId, itemId, qty }) });
    const j = (await res.json()) as { ok?: boolean; wipAdded?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Consumption failed", j.message); return; }
    toast.success("Consumed into WIP", `Added ${formatInr(j.wipAdded)} to WIP.`);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader screenId="W04" title="Material consumption" subtitle="Charge actual consumed quantities from job custody into Work in Progress (WIP)." offlineMode="Queue" />
      <SectionTabBar tabs={WORK_ORDER_TABS} ariaLabel="Work order workflow" />
      <form onSubmit={submit} className="grid gap-4 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6 sm:grid-cols-2">
        <select required value={runId} onChange={(e) => setRunId(e.target.value)} className="ds-control text-[14px]">{runs.map((r) => <option key={r.id} value={r.id}>{r.order_number} · {r.output_name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty consumed" className="ds-control text-[14px]" />
        <button type="submit" disabled={!runId || !itemId} className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Record consumption</button>
      </form>
    </div>
  );
}
