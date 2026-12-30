"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Download, ArrowUpRight, ShieldCheck, Factory, TrendingUp, Layers } from "lucide-react";
import { PageHeader, StatusPill, IconBadge } from "@/components/primitives";
import { SectionTabBar, REPORT_TABS } from "@/components/ui/section-tab-bar";
import { BentoCard } from "@/components/bento-visuals";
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
  { key: "valuation", id: "R02", title: "Stock & Valuation", desc: "Owned qty and moving weighted-average carrying value by SKU.", href: "/app/r02-value", tone: "emerald" as const, icon: Layers, span: "lg:col-span-2" },
  { key: "trade", id: "R04", title: "Trade & Margin", desc: "Posted sales invoices, purchase bills, credits, and expenses.", href: "/app/r04-margin", tone: "indigo" as const, icon: TrendingUp, span: "lg:col-span-1" },
  { key: "ageing", id: "R03", title: "Ageing & Demand", desc: "Idle stock dates and last movement velocity.", href: "/app/r03-demand", tone: "amber" as const, icon: BarChart3, span: "lg:col-span-1" },
  { key: "factory", id: "R05", title: "Factory & Custody", desc: "Active WIP value, vendor-held job work, and checked-out tools.", href: "/app/r05-factory", tone: "slate" as const, icon: Factory, span: "lg:col-span-1" },
  { key: "exceptions", id: "R06", title: "Trace & Exceptions", desc: "Audit trail, lot recall holds, and rejected/conflicted sync receipts.", href: "/app/r06-exceptions", tone: "red" as const, icon: ShieldCheck, span: "lg:col-span-1" },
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
        title="Reports"
        subtitle={meta.asOf ? `Live reports updated ${new Date(meta.asOf).toLocaleString()}.` : "Live business, stock, margin and factory reports."}
        offlineMode="Cached"
      />
      <SectionTabBar tabs={REPORT_TABS} ariaLabel="Reports" />
      <BentoCard
        variant="soft"
        title="Reporting suite"
        subtitle={meta.asOf ? `Updated ${new Date(meta.asOf).toLocaleString()}` : "Computed directly from your confirmed stock ledger."}
      >
        <div className="flex flex-wrap gap-2 text-[12px] font-medium text-[#4B5057]">
          <span className="rounded-[4px] border border-[#E2E2DD] bg-white px-2.5 py-0.5 text-[#141517]">5 live reports</span>
          <span className="rounded-[4px] border border-[#E2E2DD] bg-white px-2.5 py-0.5">GST & valuation ready</span>
          <span className="rounded-[4px] border border-[#E2E2DD] bg-white px-2.5 py-0.5">CSV export</span>
        </div>
      </BentoCard>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => {
          const Icon = r.icon;
          return (
            <div
              key={r.id}
              className={`ds-card-interactive flex flex-col justify-between rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-6 ${r.span}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <IconBadge tone={r.tone} size="md">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </IconBadge>
                  <ArrowUpRight className="h-4 w-4 text-[#9AA3AE]" />
                </div>
                <h2 className="mt-4 text-[18px] font-extrabold tracking-[-0.03em] text-[#141517]">
                  {r.title}
                </h2>
                <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-[#5A5F66]">
                  {r.desc}
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Link
                  href={r.href}
                  className="inline-flex min-h-[42px] items-center rounded-[5px] bg-[#0F4C81] px-5 text-[13.5px] font-semibold text-white hover:bg-[#0B3A63]"
                >
                  Run report
                </Link>
                <button
                  type="button"
                  onClick={() => void exportCsv(r.key)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-4 text-[13.5px] font-semibold text-[#22252A] hover:bg-[#EFEFEC] cursor-pointer"
                >
                  <Download className="h-4 w-4" strokeWidth={1.75} /> CSV
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {exportsList.length > 0 && (
        <div className="ds-table-wrap">
          <div className="border-b border-[#E2E2DD] px-5 py-4 text-[16px] font-bold tracking-[-0.02em] text-[#141517]">
            Recent exports
          </div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
              <tr>
                <th className="px-5 py-3">File</th>
                <th className="px-5 py-3">Report</th>
                <th className="px-5 py-3 text-right">Rows</th>
                <th className="px-5 py-3">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2DD]">
              {exportsList.map((e) => (
                <tr key={e.id} className="hover:bg-[#FAFAF8]">
                  <td className="px-5 py-3 font-mono text-[13px] font-semibold text-[#141517]">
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
