"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ShoppingBag,
  Wrench,
  RefreshCw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  PageHeader,
  MetricCard,
  LoadingSkeleton,
  ErrorState,
  EmptyState,
  StatusPill,
  formatInr,
  formatQtyDisplay,
} from "@/components/primitives";

interface DashboardPayload {
  asOf: string;
  rev: string;
  kpis: {
    inventoryValue: string;
    activeStockedSkus: number;
    availableQty: string;
    reservedQty: string;
    holdQty: string;
    transitQty: string;
    vendorHeldQty: string;
    lowStockCount: number;
    outOfStockCount: number;
    pendingPurchaseOrders: number;
    pendingSalesOrders: number;
    pendingJobWork: number;
    overdueToolReturns: number;
  };
  recentDocuments: {
    id: string;
    kind: string;
    state: string;
    number: string | null;
    business_date: string;
    party_name: string | null;
  }[];
  movementTrend: {
    day: string;
    inward_value: string;
    outward_value: string;
  }[];
}

export default function DashboardHomePage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/dashboard");
      const json = (await res.json()) as DashboardPayload & { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Unable to load dashboard.");
        return;
      }
      setData(json);
    } catch {
      setError("Reconnect to load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  const chartData = (data?.movementTrend ?? []).map((t) => ({
    day: t.day.slice(5),
    Inward: Number(t.inward_value),
    Outward: Number(t.outward_value),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="A05"
        title="Home"
        subtitle={
          data
            ? `Confirmed ledger rev ${data.rev} · As of ${new Date(data.asOf).toLocaleString()}`
            : "Real-time inventory overview backed by PostgreSQL"
        }
        offlineMode="Cached"
        actions={
          <>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px] font-medium text-[#172B40] hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <Link
              href="/app/p02-receive"
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white hover:bg-[#064B9A]"
            >
              <ArrowDownToLine className="h-4 w-4" />
              Receive purchase
            </Link>
          </>
        }
      />



      {/* Primary Workflow Shortcuts */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/app/p02-receive"
          className="flex items-center gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-3.5 hover:border-[#0859B6]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#EBF3FC] text-[#0859B6]">
            <ArrowDownToLine className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-[#172B40]">Receive Purchase</p>
            <p className="text-[11px] text-[#526579]">GRN · P02</p>
          </div>
        </Link>
        <Link
          href="/app/s06-invoice"
          className="flex items-center gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-3.5 hover:border-[#0859B6]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#E8F5F0] text-[#11664D]">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-[#172B40]">Sell Now</p>
            <p className="text-[11px] text-[#526579]">Dispatch & Invoice · S06</p>
          </div>
        </Link>
        <Link
          href="/app/i04-issue"
          className="flex items-center gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-3.5 hover:border-[#0859B6]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#FFF5E5] text-[#A15C05]">
            <ArrowUpFromLine className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-[#172B40]">Issue Material</p>
            <p className="text-[11px] text-[#526579]">Consume or Custody · I04</p>
          </div>
        </Link>
        <Link
          href="/app/a06-quick"
          className="flex items-center gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-3.5 hover:border-[#0859B6]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-slate-100 text-[#172B40]">
            <Wrench className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-[#172B40]">Quick Entry</p>
            <p className="text-[11px] text-[#526579]">Offline Queue · A06</p>
          </div>
        </Link>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        <>
          {/* Live KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              label="Total inventory value"
              value={formatInr(data.kpis.inventoryValue)}
              hint={`${data.kpis.activeStockedSkus} stocked SKUs`}
              tone="primary"
              href="/app/r02-value"
            />
            <MetricCard
              label="Available stock (base units)"
              value={formatQtyDisplay(data.kpis.availableQty)}
              hint={`Reserved: ${formatQtyDisplay(data.kpis.reservedQty)} · Hold: ${formatQtyDisplay(data.kpis.holdQty)}`}
              tone="success"
              href="/app/i01-balances"
            />
            <MetricCard
              label="Low / Out of stock"
              value={`${data.kpis.lowStockCount} / ${data.kpis.outOfStockCount}`}
              hint="Below reorder / zero owned"
              tone={data.kpis.lowStockCount > 0 || data.kpis.outOfStockCount > 0 ? "warning" : "default"}
              href="/app/i09-reorder"
            />
            <MetricCard
              label="Pending POs / SOs"
              value={`${data.kpis.pendingPurchaseOrders} / ${data.kpis.pendingSalesOrders}`}
              hint="Open confirmed or partial"
              href="/app/p01-order"
            />
            <MetricCard
              label="In-transit stock"
              value={formatQtyDisplay(data.kpis.transitQty)}
              hint="Between warehouses"
              href="/app/i05-transfer"
            />
            <MetricCard
              label="Vendor-held / Job work"
              value={`${formatQtyDisplay(data.kpis.vendorHeldQty)}`}
              hint={`${data.kpis.pendingJobWork} open challans`}
              href="/app/j03-settlement"
            />
            <MetricCard
              label="Overdue tool returns"
              value={data.kpis.overdueToolReturns}
              hint="Past expected return date"
              tone={data.kpis.overdueToolReturns > 0 ? "danger" : "default"}
              href="/app/t03-checkin"
            />
            <MetricCard
              label="Reports & audit"
              value="R01"
              hint="Valuation, margin & trace"
              href="/app/r01-reports"
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            {/* Inward vs Outward Trend */}
            <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4 lg:col-span-3">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-medium text-[#172B40]">
                  Stock inward vs outward value (14 days)
                </h2>
                <Link href="/app/r02-value" className="text-[12px] font-medium text-[#0859B6] hover:underline">
                  Full report
                </Link>
              </div>
              {chartData.length === 0 ? (
                <EmptyState
                  title="No stock movements recorded yet"
                  description="Post an opening balance (M12), receipt (I03/P02), or dispatch (S05/S06) to populate real inward and outward trends."
                  action={
                    <Link
                      href="/app/m01-item"
                      className="inline-flex h-9 items-center rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white"
                    >
                      Add first item
                    </Link>
                  }
                />
              ) : (
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E1E7EF" />
                      <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#526579" }} />
                      <YAxis tick={{ fontSize: 12, fill: "#526579" }} />
                      <Tooltip />
                      <Bar dataKey="Inward" fill="#11664D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Outward" fill="#0859B6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Recent Transactions */}
            <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-medium text-[#172B40]">Recent transactions</h2>
                <Link href="/app/i02-history" className="text-[12px] font-medium text-[#0859B6] hover:underline">
                  Ledger
                </Link>
              </div>
              {data.recentDocuments.length === 0 ? (
                <div className="rounded-[6px] border border-dashed border-[#E1E7EF] p-6 text-center text-[13px] text-[#526579]">
                  No posted documents yet. Your stock journal will appear here as transactions are confirmed.
                </div>
              ) : (
                <ul className="divide-y divide-[#E1E7EF]">
                  {data.recentDocuments.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between py-2.5 text-[13px]">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#172B40]">
                          {doc.number ?? doc.kind}
                        </p>
                        <p className="truncate text-[12px] text-[#526579]">
                          {doc.party_name ?? doc.kind} · {doc.business_date}
                        </p>
                      </div>
                      <StatusPill
                        tone={
                          doc.state === "posted" || doc.state === "closed"
                            ? "success"
                            : doc.state === "reversed"
                              ? "danger"
                              : "primary"
                        }
                      >
                        {doc.state}
                      </StatusPill>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
