"use client";

import React, { useEffect, useState } from "react";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { SectionTabBar, REPORT_TABS } from "@/components/ui/section-tab-bar";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface Row { id: string; kind: string; number: string; business_date: string; party_name: string | null; line_net: string; doc_total: string }

export default function TradeReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/v1/reports?report=trade").then((r) => r.json()).then((j: { rows?: Row[] }) => setRows(j.rows ?? [])).finally(() => setLoading(false));
  }, []);
  const columns: ColumnDef<Row>[] = [
    { key: "num", header: "Document", csvValue: (r) => r.number, render: (r) => <span className="font-mono text-[12px] font-medium">{r.number}</span> },
    { key: "kind", header: "Type", csvValue: (r) => r.kind, render: (r) => <StatusPill tone="primary">{r.kind}</StatusPill> },
    { key: "party", header: "Party", csvValue: (r) => r.party_name ?? "", render: (r) => r.party_name ?? "—" },
    { key: "date", header: "Date", csvValue: (r) => r.business_date, render: (r) => r.business_date },
    { key: "amt", header: "Total", align: "right", csvValue: (r) => r.doc_total, render: (r) => formatInr(Number(r.doc_total) || Number(r.line_net)) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader screenId="R04" title="Trade & margin" subtitle="Sales invoices, purchase bills, credit notes, vendor credits, and expenses." offlineMode="Cached" />
      <SectionTabBar tabs={REPORT_TABS} ariaLabel="Reports" />
      <DataTable rows={rows} columns={columns} loading={loading} exportName="trade-report" emptyTitle="No trade documents posted yet" emptyDescription="Post sales invoices or purchase bills to analyze margins and totals." />
    </div>
  );
}
