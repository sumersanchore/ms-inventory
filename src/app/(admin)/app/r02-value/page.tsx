"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, formatInr, formatQtyDisplay } from "@/components/primitives";
import { SectionTabBar, REPORT_TABS } from "@/components/ui/section-tab-bar";
import { BentoCard, SegmentedMeter } from "@/components/bento-visuals";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface Row { id: string; sku: string; name: string; unit_symbol: string; owned_qty: string; carrying_value: string; avg_cost: string }

export default function ValuationReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/v1/reports?report=valuation").then((r) => r.json()).then((j: { rows?: Row[] }) => setRows(j.rows ?? [])).finally(() => setLoading(false));
  }, []);
  const total = rows.reduce((s, r) => s + Number(r.carrying_value), 0);
  const topSorted = [...rows].sort((a, b) => Number(b.carrying_value) - Number(a.carrying_value));
  const palette = ["#0F4C81", "#1B5C7A", "#9A5B00", "#5A5F66"];
  const topThree = topSorted.slice(0, 3);
  const restVal = topSorted.slice(3).reduce((s, r) => s + Number(r.carrying_value), 0);
  const segments = [
    ...topThree.map((r, i) => ({
      label: r.name.length > 18 ? `${r.name.slice(0, 18)}…` : r.name,
      value: Number(r.carrying_value),
      displayValue: formatInr(r.carrying_value),
      color: palette[i] ?? "#0F4C81",
    })),
    ...(restVal > 0
      ? [{ label: "Other SKUs", value: restVal, displayValue: formatInr(restVal), color: "#9AA3AE" }]
      : []),
  ];
  const columns: ColumnDef<Row>[] = [
    { key: "sku", header: "Item", csvValue: (r) => `${r.sku} ${r.name}`, render: (r) => <div><p className="font-medium">{r.name}</p><p className="font-mono text-[11px] text-[#5A5F66]">{r.sku}</p></div> },
    { key: "qty", header: "Owned Qty", align: "right", csvValue: (r) => r.owned_qty, render: (r) => `${formatQtyDisplay(r.owned_qty)} ${r.unit_symbol}` },
    { key: "avg", header: "Avg Unit Cost", align: "right", csvValue: (r) => r.avg_cost, render: (r) => formatInr(r.avg_cost) },
    { key: "val", header: "Carrying Value", align: "right", sortable: true, sortValue: (r) => Number(r.carrying_value), csvValue: (r) => r.carrying_value, render: (r) => <span className="font-semibold">{formatInr(r.carrying_value)}</span> },
    { key: "drill", header: "", align: "right", render: (r) => <Link href={`/app/i02-history?itemId=${r.id}`} className="text-[13px] font-bold text-[#0F4C81] hover:text-[#0B3A63] hover:underline cursor-pointer">Ledger</Link> },
  ];
  return (
    <div className="space-y-6">
      <PageHeader screenId="R02" title="Stock & valuation" subtitle={`Total carrying value across all SKUs: ${formatInr(total)} (unlike units are aggregated strictly by value).`} offlineMode="Cached" />
      <SectionTabBar tabs={REPORT_TABS} ariaLabel="Reports" />
      {!loading && rows.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <BentoCard variant="soft" title="Total Carrying Value" className="lg:col-span-4">
            <p className="text-[26px] font-bold leading-none tracking-[-0.02em] text-[#141517] tabular-nums">
              {formatInr(total)}
            </p>
            <p className="mt-2 text-[12px] text-[#5A5F66]">
              Moving weighted-average value · {rows.length} SKUs
            </p>
          </BentoCard>
          <BentoCard eyebrow="Value Concentration" title="Top SKUs holding your capital" className="lg:col-span-8">
            <SegmentedMeter segments={segments} emptyLabel="No valued stock yet." />
          </BentoCard>
        </div>
      )}
      <DataTable rows={rows} columns={columns} loading={loading} exportName="valuation-report" emptyTitle="No items to value yet" emptyDescription="Add items and post receipts or opening balances." />
    </div>
  );
}
