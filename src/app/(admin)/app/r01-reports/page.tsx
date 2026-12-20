"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Download } from "lucide-react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface ExportJob { id: string; report_key: string; format: string; state: string; file_name: string; row_count: number; created_at: string }

const REPORTS = [
  { key: "valuation", id: "R02", title: "Stock & Valuation", desc: "Owned qty and moving weighted-average carrying value by SKU.", href: "/app/r02-value" },
  { key: "ageing", id: "R03", title: "Ageing & Demand", desc: "Idle stock dates and last movement velocity.", href: "/app/r03-demand" },
  { key: "trade", id: "R04", title: "Trade & Margin", desc: "Posted sales invoices, purchase bills, credits, and expenses.", href: "/app/r04-margin" },
  { key: "factory", id: "R05", title: "Factory & Custody", desc: "Active WIP value, vendor-held job work, and checked-out tools.", href: "/app/r05-factory" },
  { key: "exceptions", id: "R06", title: "Trace & Exceptions", desc: "Audit trail, lot recall holds, and rejected/conflicted sync receipts.", href: "/app/r06-exceptions" },
];

export default function ReportCentrePage() {
  const toast = useToast();
  const [exportsList, setExportsList] = useState<ExportJob[]>([]);
  const [meta, setMeta] = useState<{ rev?: string; asOf?: string }>({});

  useEffect(() => {
    fetch("/api/v1/reports?report=summary").then((r) => r.json()).then((j: { exports?: ExportJob[]; rev?: string; asOf?: string }) => {
      setExportsList(j.exports ?? []);
      setMeta({ ...(j.rev ? { rev: j.rev } : {}), ...(j.asOf ? { asOf: j.asOf } : {}) });
    }).catch(() => {});
  }, []);

  async function exportCsv(reportKey: string) {
    const res = await fetch("/api/v1/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportKey }) });
    const j = (await res.json()) as { ok?: boolean; csv?: string; fileName?: string };
    if (!res.ok || !j.ok || !j.csv) { toast.error("Export failed"); return; }
    const blob = new Blob([j.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = j.fileName ?? `${reportKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported", j.fileName);
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="R01" title="Report centre" subtitle={`Live PostgreSQL reports reconciled to ledger rev ${meta.rev ?? "0"}.`} offlineMode="Cached" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <div key={r.id} className="flex flex-col justify-between rounded-[6px] border border-[#E1E7EF] bg-white p-5">
            <div>
              <div className="flex items-center justify-between">
                <BarChart3 className="h-5 w-5 text-[#0859B6]" />
                <span className="rounded bg-[#E1E7EF] px-1.5 py-0.5 font-mono text-[11px] font-semibold">{r.id}</span>
              </div>
              <h2 className="mt-3 text-[15px] font-semibold text-[#172B40]">{r.title}</h2>
              <p className="mt-1 text-[13px] text-[#526579]">{r.desc}</p>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Link href={r.href} className="inline-flex h-9 items-center rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Run report</Link>
              <button type="button" onClick={() => void exportCsv(r.key)} className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]">
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            </div>
          </div>
        ))}
      </div>
      {exportsList.length > 0 && (
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
          <div className="border-b border-[#E1E7EF] px-4 py-3 text-[14px] font-medium">Recent exports</div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2">File</th><th className="px-4 py-2">Report</th><th className="px-4 py-2 text-right">Rows</th><th className="px-4 py-2">State</th></tr></thead>
            <tbody className="divide-y divide-[#E1E7EF]">
              {exportsList.map((e) => <tr key={e.id}><td className="px-4 py-2 font-mono text-[12px]">{e.file_name}</td><td className="px-4 py-2">{e.report_key}</td><td className="px-4 py-2 text-right tabular-nums">{e.row_count}</td><td className="px-4 py-2"><StatusPill tone="success">{e.state}</StatusPill></td></tr>)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
