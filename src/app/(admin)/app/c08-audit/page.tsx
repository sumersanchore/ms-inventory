"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Audit { id: string; action: string; subject: string; reason: string | null; at_time: string }

export default function DataAuditPage() {
  const toast = useToast();
  const [audits, setAudits] = useState<Audit[]>([]);

  useEffect(() => {
    fetch("/api/v1/settings").then((r) => r.json()).then((j: { audits?: Audit[] }) => setAudits(j.audits ?? [])).catch(() => {});
  }, []);

  async function exportAll() {
    const res = await fetch("/api/v1/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportKey: "valuation" }) });
    const j = (await res.json()) as { csv?: string; fileName?: string };
    if (!j.csv) { toast.error("Export failed"); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([j.csv], { type: "text/csv;charset=utf-8" }));
    a.download = j.fileName ?? "data-export.csv";
    a.click();
    toast.success("Export generated");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="C08"
        title="Data export & audit"
        subtitle="Inspect immutable audit events and export tenant-scoped data snapshots."
        offlineMode="Online"
        actions={<button type="button" onClick={() => void exportAll()} className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white"><Download className="h-4 w-4" /> Export data</button>}
      />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Reason</th><th className="px-4 py-2.5">Time</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {audits.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No audit events recorded yet.</td></tr> : audits.map((a) => (
              <tr key={a.id}><td className="px-4 py-2.5 font-mono text-[12px]">{a.action}</td><td className="px-4 py-2.5 font-mono text-[11px]">{a.subject}</td><td className="px-4 py-2.5">{a.reason ?? "—"}</td><td className="px-4 py-2.5 text-[12px] text-[#526579]">{new Date(a.at_time).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
