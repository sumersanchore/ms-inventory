"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Batch { id: string; entity_type: string; file_name: string; state: string; total_rows: number; valid_rows: number; error_rows: number; created_at: string }

const SAMPLE_CSV: Record<string, string> = {
  items: "sku,name,kind,unit,purchase_rate,sales_rate,hsn_sac\nMS-ROD-16,MS Bright Rod 16mm,raw_material,kg,60,78,7214\nBOLT-M10,Hex Bolt M10 SS,consumable,pcs,4.5,8,7318",
  parties: "name,customer,supplier,gstin,phone,email\nApex Steels,false,true,27AABCA1234F1Z5,9820011223,sales@apex.example\nMetro Fab,true,false,,9811122334,buy@metro.example",
  employees: "code,name,department,designation\nEMP-101,Suresh Patil,Machine Shop,Operator\nEMP-102,Anita Desai,Stores,Storekeeper",
};

export default function ImportWizardPage() {
  const toast = useToast();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [entityType, setEntityType] = useState<"items" | "parties" | "employees">("items");
  const [fileName, setFileName] = useState("import.csv");
  const [csvText, setCsvText] = useState(SAMPLE_CSV.items!);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/imports");
    const j = (await r.json()) as { batches?: Batch[] };
    setBatches(j.batches ?? []);
  }, []);

  useScheduledLoad(load);

  async function runImport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, fileName, csvText }),
      });
      const j = (await res.json()) as { ok?: boolean; importedRows?: number; errorRows?: number; message?: string };
      if (!res.ok || !j.ok) { toast.error("Import failed", j.message); return; }
      toast.success("Batch imported", `${j.importedRows} imported, ${j.errorRows} error(s).`);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M11" title="Import wizard" subtitle="Validate and import CSV batches with row-level savepoint diagnostics." offlineMode="Online" />
      <form onSubmit={runImport} className="space-y-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={entityType} onChange={(e) => { const v = e.target.value as typeof entityType; setEntityType(v); setCsvText(SAMPLE_CSV[v]!); }} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            <option value="items">Items</option>
            <option value="parties">Customers & Suppliers</option>
            <option value="employees">Employees</option>
          </select>
          <input value={fileName} onChange={(e) => setFileName(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          <label className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[6px] border border-[#E1E7EF] bg-[#F5F7FA] px-3 text-[13px] font-medium">
            Upload .csv file
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setFileName(f.name);
              void f.text().then(setCsvText);
            }} />
          </label>
        </div>
        <textarea rows={6} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full rounded-[6px] border border-[#E1E7EF] p-3 font-mono text-[12px]" />
        <div className="flex justify-end">
          <button type="submit" disabled={busy} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white disabled:opacity-50">
            {busy ? "Importing..." : "Import valid batch"}
          </button>
        </div>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">File</th><th className="px-4 py-2.5">Entity</th><th className="px-4 py-2.5 text-right">Imported</th><th className="px-4 py-2.5 text-right">Errors</th><th className="px-4 py-2.5">State</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {batches.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No imports run yet.</td></tr> : batches.map((b) => (
              <tr key={b.id}><td className="px-4 py-2.5 font-medium">{b.file_name}</td><td className="px-4 py-2.5">{b.entity_type}</td><td className="px-4 py-2.5 text-right tabular-nums text-[#11664D]">{b.valid_rows}</td><td className="px-4 py-2.5 text-right tabular-nums text-[#A12222]">{b.error_rows}</td><td className="px-4 py-2.5"><StatusPill tone="success">{b.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
