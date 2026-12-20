"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, formatInr, formatQtyDisplay } from "@/components/primitives";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface Row { id: string; sku: string; name: string; unit_symbol: string; owned_qty: string; carrying_value: string; avg_cost: string }

export default function ValuationReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/v1/reports?report=valuation").then((r) => r.json()).then((j: { rows?: Row[] }) => setRows(j.rows ?? [])).finally(() => setLoading(false));
  }, []);
  const total = rows.reduce((s, r) => s + Number(r.carrying_value), 0);
  const columns: ColumnDef<Row>[] = [
    { key: "sku", header: "Item", csvValue: (r) => `${r.sku} ${r.name}`, render: (r) => <div><p className="font-medium">{r.name}</p><p className="font-mono text-[11px] text-[#64748B]">{r.sku}</p></div> },
    { key: "qty", header: "Owned Qty", align: "right", csvValue: (r) => r.owned_qty, render: (r) => `${formatQtyDisplay(r.owned_qty)} ${r.unit_symbol}` },
    { key: "avg", header: "Avg Unit Cost", align: "right", csvValue: (r) => r.avg_cost, render: (r) => formatInr(r.avg_cost) },
    { key: "val", header: "Carrying Value", align: "right", sortable: true, sortValue: (r) => Number(r.carrying_value), csvValue: (r) => r.carrying_value, render: (r) => <span className="font-semibold">{formatInr(r.carrying_value)}</span> },
    { key: "drill", header: "", align: "right", render: (r) => <Link href={`/app/i02-history?itemId=${r.id}`} className="text-[13px] font-bold text-[#0057A8] hover:text-[#005097] hover:underline cursor-pointer">Ledger</Link> },
  ];
  return (
    <div className="space-y-6">
      <PageHeader screenId="R02" title="Stock & valuation" subtitle={`Total carrying value across all SKUs: ${formatInr(total)} (unlike units are aggregated strictly by value).`} offlineMode="Cached" />
      <DataTable rows={rows} columns={columns} loading={loading} exportName="valuation-report" emptyTitle="No items to value yet" emptyDescription="Add items and post receipts or opening balances." />
    </div>
  );
}
