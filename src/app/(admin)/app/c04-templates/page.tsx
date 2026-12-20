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
    <div className="space-y-6">
      <PageHeader screenId="C04" title="Document settings" subtitle="Configure fiscal-year document numbering prefixes without consuming live numbers." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-4">
        <select value={docKind} onChange={(e) => setDocKind(e.target.value)} className="ds-control text-[14px]">
          {["invoice", "dispatch", "quote", "sale_order", "purchase_order", "grn", "purchase_bill", "payment"].map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <input required value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} placeholder="INV" className="ds-control font-mono text-[14px]" />
        <input type="number" min={1} max={10} value={padding} onChange={(e) => setPadding(e.target.value)} className="ds-control text-[14px]" />
        <button type="submit" className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Save template</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Document Type</th><th className="px-5 py-3.5">Prefix</th><th className="px-5 py-3.5">Sample Format</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {series.map((s) => (
              <tr key={s.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-medium">{s.doc_kind}</td><td className="px-5 py-3.5 font-mono text-[12px]">{s.prefix}</td><td className="px-5 py-3.5 font-mono text-[12px] text-[#64748B]">{s.prefix}/2026-27/{"1".padStart(s.padding, "0")}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
