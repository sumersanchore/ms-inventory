"use client";

import React, { useCallback, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku: string; name: string }
interface Recipe {
  id: string;
  output_name: string;
  sku: string;
  revision: number;
  yield_qty: string;
  activated_at: string | null;
  retired_at: string | null;
  ingredients: { name: string; qty: string }[] | null;
}

interface IngredientRow {
  uid: string;
  itemId: string;
  qty: string;
}

function emptyIng(): IngredientRow {
  return { uid: Math.random().toString(36).slice(2, 9), itemId: "", qty: "" };
}

export default function BomPage() {
  const toast = useToast();
  const [items, setItems] = useState<Opt[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [outputItemId, setOutputItemId] = useState("");
  const [yieldQty, setYieldQty] = useState("");
  const [ingredients, setIngredients] = useState<IngredientRow[]>([emptyIng()]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/production"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { recipes?: Recipe[] };
    const bj = (await br.json()) as { items?: Opt[] };
    setRecipes(pj.recipes ?? []);
    setItems(bj.items ?? []);
    if (bj.items?.[0] && !outputItemId) setOutputItemId(bj.items[0].id);
  }, [outputItemId]);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const validIngs = ingredients.filter((i) => i.itemId && Number(i.qty) > 0);
    if (!outputItemId || !yieldQty || validIngs.length === 0) {
      toast.error("Select output item, yield qty, and at least one ingredient");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "recipe_activate",
          outputItemId,
          yieldQty,
          ingredients: validIngs.map((i) => ({ itemId: i.itemId, qty: i.qty })),
        }),
      });
      const j = (await res.json()) as { ok?: boolean; revision?: number; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("BOM error", j.message);
        return;
      }
      toast.success("BOM revision activated", `Rev ${j.revision} (${validIngs.length} ingredients)`);
      setYieldQty("");
      setIngredients([emptyIng()]);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="W01"
        title="Bill of materials"
        subtitle="Activate multi-ingredient versioned recipes with automatic retirement of previous revisions."
        offlineMode="Online"
      />

      <form onSubmit={save} className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[12px] font-semibold text-[#141517]">Finished / Output item *</label>
            <select value={outputItemId} onChange={(e) => setOutputItemId(e.target.value)} className="mt-1 ds-control w-full text-[13px]">
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.sku})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#141517]">Output yield qty *</label>
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={yieldQty}
              onChange={(e) => setYieldQty(e.target.value)}
              placeholder="e.g. 1000"
              className="mt-1 ds-control w-full text-[13px] tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[#141517]">Raw Material Ingredients</p>
            <button
              type="button"
              onClick={() => setIngredients((prev) => [...prev, emptyIng()])}
              className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#C9C9C2] bg-white px-2.5 text-[11.5px] font-semibold text-[#0F4C81] hover:bg-[#EEF3F8] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add ingredient
            </button>
          </div>

          {ingredients.map((row) => (
            <div key={row.uid} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={row.itemId}
                onChange={(e) =>
                  setIngredients((prev) =>
                    prev.map((x) => (x.uid === row.uid ? { ...x, itemId: e.target.value } : x)),
                  )
                }
                className="ds-control flex-1 text-[13px]"
              >
                <option value="">Choose raw material…</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.sku})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={row.qty}
                onChange={(e) =>
                  setIngredients((prev) =>
                    prev.map((x) => (x.uid === row.uid ? { ...x, qty: e.target.value } : x)),
                  )
                }
                placeholder="Input qty"
                className="ds-control w-full sm:w-36 text-right text-[13px] tabular-nums"
              />
              {ingredients.length > 1 && (
                <button
                  type="button"
                  aria-label="Remove ingredient"
                  onClick={() => setIngredients((prev) => prev.filter((x) => x.uid !== row.uid))}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] border border-[#E2E2DD] bg-white text-[#5A5F66] hover:bg-[#FDF2F1] hover:text-[#B42318] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || !outputItemId}
            className="h-9 rounded-[5px] bg-[#0F4C81] px-5 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Activating…" : "Activate BOM revision"}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-[6px] border border-[#E2E2DD] bg-white">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5A5F66]">
            <tr>
              <th className="px-4 py-2.5">Output Item</th>
              <th className="px-4 py-2.5">Rev</th>
              <th className="px-4 py-2.5 text-right">Yield</th>
              <th className="px-4 py-2.5">Ingredients</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFEC]">
            {recipes.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5A5F66]">
                  No BOM recipes created yet.
                </td>
              </tr>
            ) : (
              recipes.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAFAF8]">
                  <td className="px-4 py-2.5 font-medium text-[#141517]">{r.output_name}</td>
                  <td className="px-4 py-2.5 font-mono text-[12px]">v{r.revision}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.yield_qty}</td>
                  <td className="px-4 py-2.5 text-[12px] text-[#4B5057]">
                    {(r.ingredients ?? []).map((x) => `${x.name} (${x.qty})`).join(", ")}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill tone={r.retired_at ? "neutral" : "success"}>
                      {r.retired_at ? "Retired" : "Active"}
                    </StatusPill>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
