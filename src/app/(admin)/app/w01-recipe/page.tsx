"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku: string; name: string }
interface Recipe { id: string; output_name: string; sku: string; revision: number; yield_qty: string; activated_at: string | null; retired_at: string | null; ingredients: { name: string; qty: string }[] | null }

export default function BomPage() {
  const toast = useToast();
  const [items, setItems] = useState<Opt[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [outputItemId, setOutputItemId] = useState("");
  const [yieldQty, setYieldQty] = useState("2");
  const [ingItemId, setIngItemId] = useState("");
  const [ingQty, setIngQty] = useState("10");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/production"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { recipes?: Recipe[] };
    const bj = (await br.json()) as { items?: Opt[] };
    setRecipes(pj.recipes ?? []);
    setItems(bj.items ?? []);
    if (bj.items?.[0] && !outputItemId) setOutputItemId(bj.items[0].id);
    if (bj.items?.[1] && !ingItemId) setIngItemId(bj.items[1].id);
    else if (bj.items?.[0] && !ingItemId) setIngItemId(bj.items[0].id);
  }, [outputItemId, ingItemId]);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "recipe_activate", outputItemId, yieldQty, ingredients: [{ itemId: ingItemId, qty: ingQty }] }) });
    const j = (await res.json()) as { ok?: boolean; revision?: number; message?: string };
    if (!res.ok || !j.ok) { toast.error("BOM error", j.message); return; }
    toast.success("BOM revision activated", `Rev ${j.revision}`);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="W01" title="Bill of materials" subtitle="Activate versioned production recipes with automatic retirement of previous revisions." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select value={outputItemId} onChange={(e) => setOutputItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>Output: {i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} placeholder="Yield qty" className="ds-control text-[14px]" />
        <select value={ingItemId} onChange={(e) => setIngItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>Input: {i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={ingQty} onChange={(e) => setIngQty(e.target.value)} placeholder="Input qty" className="ds-control text-[14px]" />
        <button type="submit" disabled={!outputItemId || !ingItemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Activate revision</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Output Item</th><th className="px-5 py-3.5">Rev</th><th className="px-5 py-3.5 text-right">Yield</th><th className="px-5 py-3.5">Ingredients</th><th className="px-5 py-3.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {recipes.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">No BOM recipes created yet.</td></tr> : recipes.map((r) => (
              <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-medium">{r.output_name}</td><td className="px-5 py-3.5">v{r.revision}</td><td className="px-5 py-3.5 text-right tabular-nums">{r.yield_qty}</td><td className="px-5 py-3.5 text-[12px]">{(r.ingredients ?? []).map((x) => `${x.name} (${x.qty})`).join(", ")}</td><td className="px-5 py-3.5"><StatusPill tone={r.retired_at ? "neutral" : "success"}>{r.retired_at ? "Retired" : "Active"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
