"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Download } from "lucide-react";
import { PageHeader, StatusPill, IconBadge } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface ExportJob {
  id: string;
  report_key: string;
  format: string;
  state: string;
  file_name: string;
  row_count: number;
  created_at: string;
}

const REPORTS = [
  { key: "valuation", id: "R02", title: "Stock & Valuation", desc: "Owned qty and moving weighted-average carrying value by SKU.", href: "/app/r02-value", tone: "blue" as const },
  { key: "ageing", id: "R03", title: "Ageing & Demand", desc: "Idle stock dates and last movement velocity.", href: "/app/r03-demand", tone: "amber" as const },
  { key: "trade", id: "R04", title: "Trade & Margin", desc: "Posted sales invoices, purchase bills, credits, and expenses.", href: "/app/r04-margin", tone: "emerald" as const },
  { key: "factory", id: "R05", title: "Factory & Custody", desc: "Active WIP value, vendor-held job work, and checked-out tools.", href: "/app/r05-factory", tone: "indigo" as const },
  { key: "exceptions", id: "R06", title: "Trace & Exceptions", desc: "Audit trail, lot recall holds, and rejected/conflicted sync receipts.", href: "/app/r06-exceptions", tone: "red" as const },
];

export default function ReportCentrePage() {
  const toast = useToast();
  const [exportsList, setExportsList] = useState<ExportJob[]>([]);
  const [meta, setMeta] = useState<{ rev?: string; asOf?: string }>({});

  useEffect(() => {
    fetch("/api/v1/reports?report=summary")
      .then((r) => r.json())
      .then((j: { exports?: ExportJob[]; rev?: string; asOf?: string }) => {
        setExportsList(j.exports ?? []);
        setMeta({ ...(j.rev ? { rev: j.rev } : {}), ...(j.asOf ? { asOf: j.asOf } : {}) });
      })
      .catch(() => {});
  }, []);

  async function exportCsv(reportKey: string) {
    const res = await fetch("/api/v1/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportKey }),
    });
    const j = (await res.json()) as { ok?: boolean; csv?: string; fileName?: string };
    if (!res.ok || !j.ok || !j.csv) {
      toast.error("Export failed");
      return;
    }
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
    <div className="space-y-6">
      <PageHeader
        screenId="R01"
        title="Report centre"
        subtitle={`Live PostgreSQL reports reconciled to ledger rev ${meta.rev ?? "0"}.`}
        offlineMode="Cached"
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <div
            key={r.id}
            className="ds-card-interactive flex flex-col justify-between rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[var(--shadow-card)]"
          >
            <div>
              <div className="flex items-center justify-between">
                <IconBadge tone={r.tone} size="md">
                  <BarChart3 className="h-5 w-5" strokeWidth={1.75} />
                </IconBadge>
                <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#475569]">
                  {r.id}
                </span>
              </div>
              <h2 className="mt-4 text-[18px] font-bold tracking-[-0.03em] text-[#0F172A]">
                {r.title}
              </h2>
              <p className="mt-1.5 text-[14px] font-medium leading-relaxed text-[#64748B]">
                {r.desc}
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2.5">
              <Link
                href={r.href}
                className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
              >
                Run report
              </Link>
              <button
                type="button"
                onClick={() => void exportCsv(r.key)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} /> CSV
              </button>
            </div>
          </div>
        ))}
      </div>
      {exportsList.length > 0 && (
        <div className="ds-table-wrap">
          <div className="border-b border-[#E2E8F0] px-5 py-4 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
            Recent exports
          </div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
              <tr>
                <th className="px-5 py-3">File</th>
                <th className="px-5 py-3">Report</th>
                <th className="px-5 py-3 text-right">Rows</th>
                <th className="px-5 py-3">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {exportsList.map((e) => (
                <tr key={e.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3 font-mono text-[13px] font-semibold text-[#0F172A]">
                    {e.file_name}
                  </td>
                  <td className="px-5 py-3 font-medium">{e.report_key}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{e.row_count}</td>
                  <td className="px-5 py-3">
                    <StatusPill tone="success">{e.state}</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
