"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Series { id: string; doc_kind: string; prefix: string; padding: number }

export default function DocumentSettingsPage() {
  const toast = useToast();
  const [series, setSeries] = useState<Series[]>([]);
  const [docKind, setDocKind] = useState("invoice");
  const [prefix, setPrefix] = useState("INV");
  const [padding, setPadding] = useState("4");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/settings");
    const j = (await r.json()) as { series?: Series[] };
    setSeries(j.series ?? []);
  }, []);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "series", docKind, prefix, padding: Number(padding) }) });
    if (!res.ok) { toast.error("Failed to save numbering series"); return; }
    toast.success("Document series updated", `Preview: ${prefix.toUpperCase()}/2026-27/${"1".padStart(Number(padding), "0")}`);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="C04" title="Document settings" subtitle="Configure fiscal-year document numbering prefixes without consuming live numbers." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-4">
        <select value={docKind} onChange={(e) => setDocKind(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          {["invoice", "dispatch", "quote", "sale_order", "purchase_order", "grn", "purchase_bill", "payment"].map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <input required value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} placeholder="INV" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        <input type="number" min={1} max={10} value={padding} onChange={(e) => setPadding(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save template</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Document Type</th><th className="px-4 py-2.5">Prefix</th><th className="px-4 py-2.5">Sample Format</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {series.map((s) => (
              <tr key={s.id}><td className="px-4 py-2.5 font-medium">{s.doc_kind}</td><td className="px-4 py-2.5 font-mono text-[12px]">{s.prefix}</td><td className="px-4 py-2.5 font-mono text-[12px] text-[#526579]">{s.prefix}/2026-27/{"1".padStart(s.padding, "0")}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
