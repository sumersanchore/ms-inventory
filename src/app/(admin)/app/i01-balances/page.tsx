"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { DataTable, type ColumnDef } from "@/components/data-table";

interface StockRow {
  item_id: string;
  key_id: string;
  location_id: string;
  id: string;
  sku: string;
  name: string;
  tracking_code: string;
  blocked: boolean;
  unit_symbol: string;
  location_code: string;
  bucket: string;
  warehouse_name: string | null;
  qty: string;
  reserved: string;
  available: string;
  avg_cost: string;
}

export default function StockExplorerPage() {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [bucketFilter, setBucketFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/v1/stock");
      const j = (await r.json()) as {
        ok?: boolean;
        balances?: Omit<StockRow, "id">[];
        asOf?: string;
        message?: string;
      };
      if (!r.ok || !j.ok) {
        setError(j.message ?? "Unable to load stock.");
        return;
      }
      const mapped = (j.balances ?? []).map((b) => ({ ...b, id: `${b.key_id}-${b.location_id}` }));
      setRows(mapped);
      setAsOf(j.asOf ?? null);
    } catch {
      setError("Reconnect to load the stock snapshot.");
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  const filtered = bucketFilter === "all" ? rows : rows.filter((r) => r.bucket === bucketFilter);

  const columns: ColumnDef<StockRow>[] = [
    {
      key: "item",
      header: "Item / Lot",
      sortable: true,
      sortValue: (r) => r.name,
      csvValue: (r) => `${r.sku} ${r.name}`,
      render: (r) => (
        <div>
          <p className="font-bold text-[#0F172A]">{r.name}</p>
          <p className="font-mono text-[12px] text-[#64748B]">
            {r.sku}
            {r.tracking_code ? ` · ${r.tracking_code}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "loc",
      header: "Location",
      csvValue: (r) => r.location_code,
      render: (r) => (
        <span className="font-medium">
          {r.location_code}{" "}
          <span className="text-[12px] text-[#64748B]">{r.warehouse_name ?? ""}</span>
        </span>
      ),
    },
    {
      key: "bucket",
      header: "Bucket",
      csvValue: (r) => r.bucket,
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusPill
            tone={
              r.bucket === "sellable"
                ? "success"
                : r.bucket === "hold"
                  ? "warning"
                  : "neutral"
            }
          >
            {r.bucket}
          </StatusPill>
          {r.blocked && <StatusPill tone="danger">Blocked</StatusPill>}
        </div>
      ),
    },
    {
      key: "qty",
      header: "On Hand",
      align: "right",
      sortable: true,
      sortValue: (r) => Number(r.qty),
      csvValue: (r) => r.qty,
      render: (r) => `${formatQtyDisplay(r.qty)} ${r.unit_symbol}`,
    },
    {
      key: "reserved",
      header: "Reserved",
      align: "right",
      hideOnMobile: true,
      csvValue: (r) => r.reserved,
      render: (r) => formatQtyDisplay(r.reserved),
    },
    {
      key: "available",
      header: "Available",
      align: "right",
      sortable: true,
      sortValue: (r) => Number(r.available),
      csvValue: (r) => r.available,
      render: (r) => (
        <span className="font-bold text-[#11664D]">{formatQtyDisplay(r.available)}</span>
      ),
    },
    {
      key: "cost",
      header: "Avg Cost",
      align: "right",
      hideOnMobile: true,
      csvValue: (r) => r.avg_cost,
      render: (r) => formatInr(r.avg_cost),
    },
    {
      key: "act",
      header: "",
      align: "right",
      render: (r) => (
        <Link
          href={`/app/i02-history?itemId=${r.item_id}`}
          className="text-[13px] font-bold text-[#0057A8] hover:text-[#005097] hover:underline"
        >
          Ledger
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="I01"
        title="Stock explorer"
        subtitle={
          asOf
            ? `Confirmed balances as of ${new Date(asOf).toLocaleString()} · Sellable, Reserved, Hold, Transit & Custody kept distinct.`
            : "Per-bucket confirmed inventory."
        }
        offlineMode="Cached"
        actions={
          <Link
            href="/app/i02-history"
            className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
          >
            View ledger
          </Link>
        }
      />
      <DataTable
        rows={filtered}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={() => void load()}
        exportName="ms-inventory-stock"
        filterSlot={
          <select
            aria-label="Filter by stock bucket"
            value={bucketFilter}
            onChange={(e) => setBucketFilter(e.target.value)}
            className="h-11 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 text-[14px] font-semibold text-[#1E293B] focus:border-[#0057A8] focus:outline-none focus:ring-4 focus:ring-[#0057A8]/12"
          >
            <option value="all">All buckets</option>
            <option value="sellable">Sellable</option>
            <option value="hold">Inspection Hold</option>
            <option value="transit">In Transit</option>
            <option value="vendor">Vendor Custody</option>
            <option value="employee">Employee Custody</option>
            <option value="job">Production WIP</option>
            <option value="scrap">Scrap</option>
          </select>
        }
        emptyTitle="No confirmed stock balances yet"
        emptyDescription="Post an opening balance (M12) or receive goods (I03 / P02) to see live warehouse balances."
      />
    </div>
  );
}
