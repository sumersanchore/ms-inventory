"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

export default function InventoryPrefsPage() {
  const toast = useToast();
  const [lockThrough, setLockThrough] = useState("");
  const [modules, setModules] = useState<string[]>(["production", "job_work", "tools"]);

  useEffect(() => {
    fetch("/api/v1/settings").then((r) => r.json()).then((j: { company?: { lock_through: string | null }; settings?: { enabled_modules: string[] } }) => {
      setLockThrough(j.company?.lock_through ?? "");
      if (Array.isArray(j.settings?.enabled_modules)) setModules(j.settings.enabled_modules);
    }).catch(() => {});
  }, []);

  function toggle(m: string) {
    setModules((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "inventory", lockThrough: lockThrough || null, enabledModules: modules }) });
    if (!res.ok) { toast.error("Failed to save inventory preferences"); return; }
    toast.success("Inventory preferences saved", "Reload to refresh sidebar module visibility.");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader screenId="C05" title="Inventory preferences" subtitle="Manage period close locks and optional industrial modules." offlineMode="Online" />
      <form onSubmit={save} className="space-y-6 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div>
          <label className="block text-[13px] font-bold text-[#0F172A]">Accounting / stock lock-through date</label>
          <input type="date" value={lockThrough} onChange={(e) => setLockThrough(e.target.value)} className="mt-1 ds-control text-[14px]" />
          <p className="mt-1 text-[12px] text-[#64748B]">Movements dated on or before this date will be rejected during posting and replay.</p>
        </div>
        <div>
          <p className="text-[13px] font-medium mb-2">Enabled industrial modules</p>
          <div className="flex flex-wrap gap-3">
            {[{ k: "production", l: "Production & BOM" }, { k: "job_work", l: "Job Work" }, { k: "tools", l: "Tools & Maintenance" }].map((m) => (
              <label key={m.k} className="flex items-center gap-2 rounded-[12px] border border-[#E2E8F0] px-3 py-2 text-[13px]">
                <input type="checkbox" checked={modules.includes(m.k)} onChange={() => toggle(m.k)} /> {m.l}
              </label>
            ))}
          </div>
        </div>
        <div className="flex justify-end"><button type="submit" className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Apply changes</button></div>
      </form>
    </div>
  );
}
