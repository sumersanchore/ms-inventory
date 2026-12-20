"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Row { id: string; name: string; description: string | null; item_count: number }

export default function TaxonomyPage() {
  const toast = useToast();
  const [categories, setCategories] = useState<Row[]>([]);
  const [brands, setBrands] = useState<Row[]>([]);
  const [catName, setCatName] = useState("");
  const [brandName, setBrandName] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/masters/taxonomy");
    const j = (await r.json()) as { categories?: Row[]; brands?: Row[] };
    setCategories(j.categories ?? []);
    setBrands(j.brands ?? []);
  }, []);

  useScheduledLoad(load);

  async function add(kind: "category" | "brand", name: string) {
    if (!name.trim()) return;
    const res = await fetch("/api/v1/masters/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, name }),
    });
    if (!res.ok) { toast.error(`Failed to save ${kind}`); return; }
    toast.success(`${kind === "category" ? "Category" : "Brand"} saved`);
    if (kind === "category") setCatName(""); else setBrandName("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M04" title="Categories & brands" subtitle="Organize industrial items for reporting, custom specifications, and filtering." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-4">
          <h2 className="text-[15px] font-medium">Categories</h2>
          <div className="flex gap-2">
            <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Raw Steel, Fasteners" className="h-10 flex-1 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
            <button type="button" onClick={() => void add("category", catName)} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save</button>
          </div>
          <ul className="divide-y divide-[#E1E7EF] text-[13px]">
            {categories.length === 0 ? <li className="py-4 text-[#526579]">No categories yet.</li> : categories.map((c) => (
              <li key={c.id} className="flex justify-between py-2.5"><span className="font-medium">{c.name}</span><span className="text-[#526579] tabular-nums">{c.item_count} items</span></li>
            ))}
          </ul>
        </div>
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-4">
          <h2 className="text-[15px] font-medium">Brands</h2>
          <div className="flex gap-2">
            <input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="e.g. Tata, Bosch, SKF" className="h-10 flex-1 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
            <button type="button" onClick={() => void add("brand", brandName)} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save</button>
          </div>
          <ul className="divide-y divide-[#E1E7EF] text-[13px]">
            {brands.length === 0 ? <li className="py-4 text-[#526579]">No brands yet.</li> : brands.map((b) => (
              <li key={b.id} className="flex justify-between py-2.5"><span className="font-medium">{b.name}</span><span className="text-[#526579] tabular-nums">{b.item_count} items</span></li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
