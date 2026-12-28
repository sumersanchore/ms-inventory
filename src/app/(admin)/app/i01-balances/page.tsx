"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { BentoCard, SegmentedMeter, HealthRing } from "@/components/bento-visuals";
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

  const sellableQty = rows.filter((r) => r.bucket === "sellable").reduce((s, r) => s + Number(r.qty), 0);
  const reservedQty = rows.reduce((s, r) => s + Number(r.reserved), 0);
  const holdQty = rows.filter((r) => r.bucket === "hold").reduce((s, r) => s + Number(r.qty), 0);
  const otherQty = rows
    .filter((r) => r.bucket !== "sellable" && r.bucket !== "hold")
    .reduce((s, r) => s + Number(r.qty), 0);
  const totalValue = rows.reduce((s, r) => s + Number(r.qty) * Number(r.avg_cost), 0);
  const blockedCount = rows.filter((r) => r.blocked).length;
  const sellablePct =
    rows.length > 0 ? Math.round(((rows.length - blockedCount) / rows.length) * 100) : 100;

  const columns: ColumnDef<StockRow>[] = [
    {
      key: "item",
      header: "Item / Lot",
      sortable: true,
      sortValue: (r) => r.name,
      csvValue: (r) => `${r.sku} ${r.name}`,
      render: (r) => (
        <div>
          <p className="font-bold text-[#141517]">{r.name}</p>
          <p className="font-mono text-[12px] text-[#5A5F66]">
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
          <span className="text-[12px] text-[#5A5F66]">{r.warehouse_name ?? ""}</span>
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
        <span className="font-bold text-[#0F4C81]">{formatQtyDisplay(r.available)}</span>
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
          className="text-[13px] font-bold text-[#0F4C81] hover:text-[#0B3A63] hover:underline"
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
        title="Current Stock"
        subtitle={
          asOf
            ? `Confirmed stock as of ${new Date(asOf).toLocaleString()} — sellable, reserved, on-hold & in-transit shown separately.`
            : "Live stock across all warehouses and storage buckets."
        }
        offlineMode="Cached"
        actions={
          <Link
            href="/app/i02-history"
            className="inline-flex min-h-[42px] items-center rounded-[5px] bg-[#0F4C81] px-4 text-[13.5px] font-semibold text-white hover:bg-[#0B3A63]"
          >
            View ledger
          </Link>
        }
      />

      {!loading && !error && rows.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <BentoCard variant="soft" title="Live Carrying Value" className="lg:col-span-4">
            <p className="text-[26px] font-bold leading-none tracking-[-0.02em] text-[#141517] tabular-nums">
              {formatInr(totalValue)}
            </p>
            <p className="mt-2 text-[12px] text-[#5A5F66]">
              Across <span className="font-semibold text-[#141517]">{rows.length}</span> stock positions
            </p>
          </BentoCard>
          <BentoCard eyebrow="Bucket Split" className="lg:col-span-5">
            <SegmentedMeter
              segments={[
                { label: "Sellable", value: sellableQty, displayValue: formatQtyDisplay(sellableQty), color: "#0F4C81" },
                { label: "Reserved", value: reservedQty, displayValue: formatQtyDisplay(reservedQty), color: "#1B5C7A" },
                { label: "Hold", value: holdQty, displayValue: formatQtyDisplay(holdQty), color: "#9A5B00" },
                { label: "Other", value: otherQty, displayValue: formatQtyDisplay(otherQty), color: "#7E8B99" },
              ]}
            />
          </BentoCard>
          <BentoCard eyebrow="Release Status" className="lg:col-span-3">
            <HealthRing
              percent={sellablePct}
              label={blockedCount === 0 ? "All clear" : `${blockedCount} blocked`}
              hint="Non-blocked stock lines"
              tone={blockedCount === 0 ? "emerald" : "copper"}
              size={84}
            />
          </BentoCard>
        </div>
      )}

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
            className="h-11 rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-3.5 text-[14px] font-semibold text-[#22252A] focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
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
        emptyTitle="No stock balances yet"
        emptyDescription="Add opening stock or receive a purchase to see live quantities here."
      />
    </div>
  );
}
