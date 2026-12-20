"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Cat { id: string; name: string }
interface Attr { id: string; category_name: string; key_name: string; label: string; data_type: string; unit_hint: string | null; required: boolean }

export default function SpecificationsPage() {
  const toast = useToast();
  const [cats, setCats] = useState<Cat[]>([]);
  const [attrs, setAttrs] = useState<Attr[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [keyName, setKeyName] = useState("");
  const [label, setLabel] = useState("");
  const [dataType, setDataType] = useState("text");
  const [unitHint, setUnitHint] = useState("");
  const [required, setRequired] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/masters/taxonomy");
    const j = (await r.json()) as { categories?: Cat[]; attributes?: Attr[] };
    setCats(j.categories ?? []);
    setAttrs(j.attributes ?? []);
    if (j.categories?.[0] && !categoryId) setCategoryId(j.categories[0].id);
  }, [categoryId]);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "attribute", categoryId, keyName, label, dataType, unitHint: unitHint || undefined, required }),
    });
    if (!res.ok) { toast.error("Failed to save specification field"); return; }
    toast.success("Specification field applied");
    setKeyName("");
    setLabel("");
    setUnitHint("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M05" title="Industrial specifications" subtitle="Define category-specific technical attributes such as grade, diameter, gauge, or voltage." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-3">
        <div>
          <label className="block text-[13px] font-medium">Category *</label>
          <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            <option value="">Select...</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Key (snake_case) *</label>
          <input required pattern="[a-zA-Z0-9_]+" value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="diameter_mm" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Label *</label>
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Diameter" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Data type</label>
          <select value={dataType} onChange={(e) => setDataType(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            <option value="text">Text</option>
            <option value="number">Number</option>
            <option value="select">Select</option>
            <option value="boolean">Yes/No</option>
            <option value="date">Date</option>
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Unit hint</label>
          <input value={unitHint} onChange={(e) => setUnitHint(e.target.value)} placeholder="mm, kg/m, V" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        </div>
        <div className="flex items-end justify-between gap-2">
          <label className="flex items-center gap-2 text-[13px] pb-2">
            <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
            Required
          </label>
          <button type="submit" disabled={!categoryId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Apply field</button>
        </div>
      </form>

      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Field</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Required</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {attrs.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No custom specifications defined yet.</td></tr> : attrs.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-2.5">{a.category_name}</td>
                <td className="px-4 py-2.5 font-medium">{a.label} <span className="font-mono text-[11px] text-[#526579]">{a.key_name}</span></td>
                <td className="px-4 py-2.5">{a.data_type}{a.unit_hint ? ` (${a.unit_hint})` : ""}</td>
                <td className="px-4 py-2.5"><StatusPill tone={a.required ? "warning" : "neutral"}>{a.required ? "Required" : "Optional"}</StatusPill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
