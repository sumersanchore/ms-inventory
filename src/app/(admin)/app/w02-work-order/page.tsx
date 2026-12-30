"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { SectionTabBar, WORK_ORDER_TABS } from "@/components/ui/section-tab-bar";
import { useToast } from "@/components/toast-provider";

interface Recipe { id: string; output_name: string; revision: number; retired_at: string | null }
interface Run { id: string; order_number: string; output_name: string; state: string; planned_qty: string; produced_qty: string; wip_balance: string }

export default function WorkOrdersPage() {
  const toast = useToast();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [recipeId, setRecipeId] = useState("");
  const [plannedQty, setPlannedQty] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/production");
    const j = (await r.json()) as { recipes?: Recipe[]; runs?: Run[] };
    const active = (j.recipes ?? []).filter((x) => !x.retired_at);
    setRecipes(active);
    setRuns(j.runs ?? []);
    if (active[0] && !recipeId) setRecipeId(active[0].id);
  }, [recipeId]);

  useScheduledLoad(load);

  async function release(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "order_release", recipeId, plannedQty }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Release failed", j.message); return; }
    toast.success("Work order released", j.number);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="W02" title="Production work orders" subtitle="Pick an active recipe (BOM) and release jobs for material issue." offlineMode="Online" />
      <SectionTabBar tabs={WORK_ORDER_TABS} ariaLabel="Work order workflow" />
      <form onSubmit={release} className="grid gap-3 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6 sm:grid-cols-3">
        <select required value={recipeId} onChange={(e) => setRecipeId(e.target.value)} className="ds-control text-[14px]">{recipes.map((r) => <option key={r.id} value={r.id}>{r.output_name} (v{r.revision})</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={plannedQty} onChange={(e) => setPlannedQty(e.target.value)} placeholder="Planned qty" className="ds-control text-[14px]" />
        <button type="submit" disabled={!recipeId} className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Release job</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">WO</th><th className="px-5 py-3.5">Output</th><th className="px-5 py-3.5 text-right">Planned</th><th className="px-5 py-3.5 text-right">Produced</th><th className="px-5 py-3.5 text-right">WIP Value</th><th className="px-5 py-3.5">State</th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {runs.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No work orders released yet.</td></tr> : runs.map((r) => (
              <tr key={r.id} className="hover:bg-[#FAFAF8] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{r.order_number}</td><td className="px-5 py-3.5 font-medium">{r.output_name}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(r.planned_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(r.produced_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(r.wip_balance)}</td><td className="px-5 py-3.5"><StatusPill tone={r.state === "closed" ? "success" : "primary"}>{r.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
