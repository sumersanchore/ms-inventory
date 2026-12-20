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
    <div className="space-y-5">
      <PageHeader screenId="W01" title="Bill of materials" subtitle="Activate versioned production recipes with automatic retirement of previous revisions." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <select value={outputItemId} onChange={(e) => setOutputItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>Output: {i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} placeholder="Yield qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <select value={ingItemId} onChange={(e) => setIngItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>Input: {i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={ingQty} onChange={(e) => setIngQty(e.target.value)} placeholder="Input qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" disabled={!outputItemId || !ingItemId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Activate revision</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Output Item</th><th className="px-4 py-2.5">Rev</th><th className="px-4 py-2.5 text-right">Yield</th><th className="px-4 py-2.5">Ingredients</th><th className="px-4 py-2.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {recipes.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No BOM recipes created yet.</td></tr> : recipes.map((r) => (
              <tr key={r.id}><td className="px-4 py-2.5 font-medium">{r.output_name}</td><td className="px-4 py-2.5">v{r.revision}</td><td className="px-4 py-2.5 text-right tabular-nums">{r.yield_qty}</td><td className="px-4 py-2.5 text-[12px]">{(r.ingredients ?? []).map((x) => `${x.name} (${x.qty})`).join(", ")}</td><td className="px-4 py-2.5"><StatusPill tone={r.retired_at ? "neutral" : "success"}>{r.retired_at ? "Retired" : "Active"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
