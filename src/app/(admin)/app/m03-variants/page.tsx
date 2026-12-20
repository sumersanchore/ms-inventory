"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, EmptyState } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Group { id: string; name: string; unit_symbol: string; variant_count: number; axes: { name: string; values: string[] }[] }
interface Unit { id: string; symbol: string }

export default function VariantsPage() {
  const toast = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [groupName, setGroupName] = useState("");
  const [skuPrefix, setSkuPrefix] = useState("");
  const [baseUnitId, setBaseUnitId] = useState("");
  const [axisName, setAxisName] = useState("Size");
  const [axisValues, setAxisValues] = useState("10mm, 12mm, 16mm");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [ir, br] = await Promise.all([fetch("/api/v1/masters/items"), fetch("/api/v1/meta/bootstrap")]);
    const ij = (await ir.json()) as { groups?: Group[] };
    const bj = (await br.json()) as { units?: Unit[] };
    setGroups(ij.groups ?? []);
    setUnits(bj.units ?? []);
    if (bj.units?.[0] && !baseUnitId) setBaseUnitId(bj.units[0].id);
  }, [baseUnitId]);

  useScheduledLoad(load);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const values = axisValues.split(",").map((s) => s.trim()).filter(Boolean);
    if (!values.length) { toast.error("Add at least one attribute value."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/masters/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "variants", groupName, skuPrefix, baseUnitId, axisName, axisValues: values }),
      });
      const json = (await res.json()) as { ok?: boolean; createdCount?: number; message?: string };
      if (!res.ok || !json.ok) { toast.error("Could not generate variants", json.message); return; }
      toast.success("Variants generated", `Created ${json.createdCount} SKUs atomically.`);
      setGroupName("");
      setSkuPrefix("");
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M03" title="Item groups & variants" subtitle="Generate deterministic SKU combinations atomically in one transaction." offlineMode="Online" />
      <form onSubmit={create} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="block text-[13px] font-medium">Group name *</label>
          <input required value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Hex Bolt SS304" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">SKU prefix *</label>
          <input required value={skuPrefix} onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())} placeholder="HEX-SS" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Base unit *</label>
          <select value={baseUnitId} onChange={(e) => setBaseUnitId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            {units.map((u) => <option key={u.id} value={u.id}>{u.symbol}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Attribute (e.g. Size)</label>
          <input required value={axisName} onChange={(e) => setAxisName(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Values (comma-separated)</label>
          <input required value={axisValues} onChange={(e) => setAxisValues(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        </div>
        <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
          <button type="submit" disabled={busy} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">
            {busy ? "Generating..." : "Create variants"}
          </button>
        </div>
      </form>

      {groups.length === 0 ? (
        <EmptyState title="No variant groups yet" description="Generate industrial size, grade, or material combinations above." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <div key={g.id} className="rounded-[6px] border border-[#E1E7EF] bg-white p-4">
              <h3 className="text-[15px] font-medium">{g.name}</h3>
              <p className="mt-1 text-[12px] text-[#526579] tabular-nums">{g.variant_count} SKUs · Unit: {g.unit_symbol}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
