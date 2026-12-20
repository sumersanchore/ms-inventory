"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface OpenRow {
  id: string;
  doc_id: string;
  doc_number: string;
  party_name: string;
  side: string;
  business_date: string;
  original_amount: string;
  settled_amount: string;
  balance_due: string;
}

export default function PartyStatementPage() {
  const [rows, setRows] = useState<OpenRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = typeof window !== "undefined" ? window.location.search : "";
      const r = await fetch(`/api/v1/finance${qs}`);
      const j = (await r.json()) as { openAmounts?: Omit<OpenRow, "id">[] };
      setRows((j.openAmounts ?? []).map((o) => ({ ...o, id: o.doc_id })));
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  const columns: ColumnDef<OpenRow>[] = [
    { key: "doc", header: "Document", csvValue: (r) => r.doc_number, render: (r) => <span className="font-mono text-[12px] font-medium">{r.doc_number}</span> },
    { key: "party", header: "Party", csvValue: (r) => r.party_name, render: (r) => r.party_name },
    { key: "side", header: "Side", csvValue: (r) => r.side, render: (r) => <StatusPill tone={r.side === "AR" || r.side === "supplier_credit" ? "primary" : "warning"}>{r.side}</StatusPill> },
    { key: "date", header: "Date", csvValue: (r) => r.business_date, render: (r) => r.business_date },
    { key: "orig", header: "Original", align: "right", csvValue: (r) => r.original_amount, render: (r) => formatInr(r.original_amount) },
    { key: "settled", header: "Settled", align: "right", csvValue: (r) => r.settled_amount, render: (r) => formatInr(r.settled_amount) },
    { key: "due", header: "Balance Due", align: "right", csvValue: (r) => r.balance_due, render: (r) => <span className={`font-semibold ${Number(r.balance_due) > 0 ? "text-[#D32F2F]" : "text-[#11664D]"}`}>{formatInr(r.balance_due)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="F03"
        title="Party statements"
        subtitle="Rebuilt live from posted invoices, bills, credits, payments, and compensating voids."
        offlineMode="Cached"
        actions={<Link href="/app/f01-settlement" className="inline-flex h-9 items-center rounded-[12px] bg-[#0057A8] px-4 text-[13px] font-medium text-white">Settle selected</Link>}
      />
      <DataTable rows={rows} columns={columns} loading={loading} exportName="ms-inventory-statements" emptyTitle="No open balances yet" emptyDescription="Post a purchase bill (P04) or sales invoice (S06) to populate party receivables and payables." />
    </div>
  );
}
