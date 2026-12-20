"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface LedgerRow {
  id: string;
  rev: string;
  leg: number;
  delta: string;
  value_delta: string;
  sku: string;
  item_name: string;
  unit_symbol: string;
  tracking_code: string;
  location_code: string;
  bucket: string;
  doc_kind: string;
  doc_number: string;
  business_date: string;
  reason: string | null;
}

export default function StockLedgerPage() {
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = typeof window !== "undefined" ? window.location.search : "";
      const r = await fetch(`/api/v1/stock/ledger${qs}`);
      const j = (await r.json()) as { ok?: boolean; ledger?: Omit<LedgerRow, "id">[]; message?: string };
      if (!r.ok || !j.ok) { setError(j.message ?? "Unable to load ledger."); return; }
      setRows((j.ledger ?? []).map((l) => ({ ...l, id: `${l.rev}-${l.leg}` })));
    } catch {
      setError("Network error while loading stock ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  const columns: ColumnDef<LedgerRow>[] = [
    { key: "rev", header: "Rev/Leg", csvValue: (r) => `${r.rev}.${r.leg}`, render: (r) => <span className="font-mono text-[12px] text-[#526579]">{r.rev}.{r.leg}</span> },
    { key: "date", header: "Date", csvValue: (r) => r.business_date, render: (r) => r.business_date },
    {
      key: "doc",
      header: "Source Document",
      csvValue: (r) => r.doc_number,
      render: (r) => (
        <div>
          <p className="font-mono text-[12px] font-medium text-[#0859B6]">{r.doc_number}</p>
          <p className="text-[11px] text-[#526579]">{r.doc_kind.replaceAll("_", " ")}{r.reason ? ` · ${r.reason}` : ""}</p>
        </div>
      ),
    },
    { key: "item", header: "Item", csvValue: (r) => `${r.sku} ${r.item_name}`, render: (r) => <span className="font-medium">{r.item_name} <span className="font-mono text-[11px] text-[#526579]">{r.sku}</span></span> },
    { key: "loc", header: "Location", csvValue: (r) => r.location_code, render: (r) => <StatusPill tone="neutral">{r.location_code} ({r.bucket})</StatusPill> },
    {
      key: "delta",
      header: "Qty Delta",
      align: "right",
      csvValue: (r) => r.delta,
      render: (r) => (
        <span className={`font-semibold ${Number(r.delta) > 0 ? "text-[#11664D]" : "text-[#A12222]"}`}>
          {Number(r.delta) > 0 ? "+" : ""}{formatQtyDisplay(r.delta)} {r.unit_symbol}
        </span>
      ),
    },
    { key: "val", header: "Value Delta", align: "right", csvValue: (r) => r.value_delta, render: (r) => formatInr(r.value_delta) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader screenId="I02" title="Stock ledger" subtitle="Immutable append-only movement journal ordered by revision and leg." offlineMode="Cached" />
      <DataTable rows={rows} columns={columns} loading={loading} error={error} onRetry={() => void load()} exportName="ms-inventory-ledger" emptyTitle="No movements posted yet" emptyDescription="Every confirmed receipt, issue, transfer, production run, and dispatch appears here." />
    </div>
  );
}
