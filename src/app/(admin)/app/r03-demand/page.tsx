"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, formatInr, formatQtyDisplay } from "@/components/primitives";
import { SectionTabBar, REPORT_TABS } from "@/components/ui/section-tab-bar";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface Row { id: string; sku: string; name: string; unit_symbol: string; owned_qty: string; carrying_value: string; last_move_date: string | null }

export default function AgeingReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/v1/reports?report=ageing").then((r) => r.json()).then((j: { rows?: Row[] }) => setRows(j.rows ?? [])).finally(() => setLoading(false));
  }, []);
  const columns: ColumnDef<Row>[] = [
    { key: "item", header: "Item", csvValue: (r) => `${r.sku} ${r.name}`, render: (r) => <span className="font-medium">{r.name} <span className="font-mono text-[11px] text-[#5A5F66]">{r.sku}</span></span> },
    { key: "qty", header: "Owned", align: "right", csvValue: (r) => r.owned_qty, render: (r) => `${formatQtyDisplay(r.owned_qty)} ${r.unit_symbol}` },
    { key: "val", header: "Value", align: "right", csvValue: (r) => r.carrying_value, render: (r) => formatInr(r.carrying_value) },
    { key: "last", header: "Last Movement", csvValue: (r) => r.last_move_date ?? "", render: (r) => r.last_move_date ?? "—" },
  ];
  return (
    <div className="space-y-6">
      <PageHeader screenId="R03" title="Ageing & demand" subtitle="Review slow-moving stock and jump to reorder alerts." offlineMode="Cached" actions={<Link href="/app/i09-reorder" className="inline-flex h-9 items-center rounded-[5px] bg-[#0F4C81] px-4 text-[13px] font-medium text-white">Reorder alerts</Link>} />
      <SectionTabBar tabs={REPORT_TABS} ariaLabel="Reports" />
      <DataTable rows={rows} columns={columns} loading={loading} exportName="ageing-report" emptyTitle="No aged inventory yet" emptyDescription="Receive stock to monitor ageing layers and movement recency." />
    </div>
  );
}
