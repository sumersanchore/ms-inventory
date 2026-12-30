"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { RefreshCw, ArrowDownToLine, Plus } from "lucide-react";
import { SetupGuideModal, type SetupChecklistTask } from "@/components/setup-guide-modal";
import { useToast } from "@/components/toast-provider";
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
  LoadingSkeleton,
  ErrorState,
  EmptyState,
  StatusPill,
  formatInr,
  formatQtyDisplay,
} from "@/components/primitives";
import { SegmentedMeter, ActionQueueTile } from "@/components/bento-visuals";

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

const DOC_LABELS: Record<string, string> = {
  purchase_order: "Purchase Order",
  grn: "Goods Receipt",
  purchase_bill: "Purchase Bill",
  purchase_return: "Purchase Return",
  vendor_credit: "Vendor Credit",
  quote: "Quotation",
  sale_order: "Sales Order",
  dispatch: "Dispatch",
  sell_now: "Invoice",
  invoice: "Invoice",
  sales_return: "Sales Return",
  credit_note: "Credit Note",
  transfer: "Transfer",
};

export default function DashboardHomePage() {
  const toast = useToast();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [checklistTasks, setChecklistTasks] = useState<SetupChecklistTask[] | undefined>(undefined);
  const [checklistVersion, setChecklistVersion] = useState<string | null>(null);
  const [checklistSaving, setChecklistSaving] = useState(false);
  const [teamActivity, setTeamActivity] = useState<{ id: string; actor_name: string; action: string; reason: string | null; at_time: string }[]>([]);

  const loadChecklist = useCallback(async (allowAutoOpen = false) => {
    try {
      const res = await fetch("/api/v1/onboarding/checklist");
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        tasks?: SetupChecklistTask[];
        version?: string;
      };
      if (!json.ok || !Array.isArray(json.tasks)) return;
      setChecklistTasks(json.tasks);
      setChecklistVersion(json.version ?? null);
      if (allowAutoOpen) {
        const hasPending = json.tasks.some((t) => !t.done && !t.skipped);
        const dismissed =
          typeof window !== "undefined" &&
          window.sessionStorage.getItem("ms_inv_setup_guide_dismissed") === "1";
        if (hasPending && !dismissed) setGuideOpen(true);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/dashboard");
      const json = (await res.json()) as DashboardPayload & { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Unable to load overview.");
        return;
      }
      setData(json);
    } catch {
      setError("Reconnect to load the overview.");
    } finally {
      setLoading(false);
    }
    void loadChecklist(true);
    fetch("/api/v1/team")
      .then((r) => r.json())
      .then((j: { activity?: { id: string; actor_name: string; action: string; reason: string | null; at_time: string }[] }) => {
        setTeamActivity((j.activity ?? []).slice(0, 5));
      })
      .catch(() => {});
  }, [loadChecklist]);

  useScheduledLoad(load);

  function closeGuide() {
    setGuideOpen(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("ms_inv_setup_guide_dismissed", "1");
    }
  }

  async function toggleChecklistSkip(task: SetupChecklistTask) {
    if (!checklistVersion || checklistSaving) return;
    setChecklistSaving(true);
    const action = task.skipped ? { unskipTask: task.key } : { skipTask: task.key };
    try {
      const res = await fetch("/api/v1/onboarding/checklist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...action, version: checklistVersion }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { message?: string };
        toast.error(json.message ?? "Could not update setup step.");
        if (res.status === 409) await loadChecklist(false);
        return;
      }
      toast.info(task.skipped ? "Step restored" : "Step skipped");
      await loadChecklist(false);
    } catch {
      toast.error("Reconnect to update the setup guide.");
    } finally {
      setChecklistSaving(false);
    }
  }

  const completedSetupCount = checklistTasks?.filter((t) => t.done).length ?? 0;
  const totalSetupCount = checklistTasks?.length ?? 0;
  const hasPendingSetup = checklistTasks ? checklistTasks.some((t) => !t.done && !t.skipped) : false;

  const chartData = (data?.movementTrend ?? []).map((t) => ({
    day: t.day.slice(5),
    Inward: Number(t.inward_value),
    Outward: Number(t.outward_value),
  }));

  const totalInward = chartData.reduce((s, d) => s + d.Inward, 0);
  const totalOutward = chartData.reduce((s, d) => s + d.Outward, 0);

  return (
    <div className="space-y-4">
      {/* Crisp Operational Header */}
      <div className="flex flex-col gap-3 border-b border-[#E2E2DD] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-[20px] font-bold tracking-[-0.02em] text-[#141517]">
            Overview
          </h1>
          {data?.asOf && (
            <span className="text-[12px] text-[#5A5F66]">
              Updated {new Date(data.asOf).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          {hasPendingSetup && totalSetupCount > 0 && (
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="rounded-[4px] border border-[#C5D6E6] bg-[#EEF3F8] px-2 py-0.5 text-[11.5px] font-medium text-[#0F4C81] hover:bg-[#E1EBF5] cursor-pointer"
            >
              Setup {completedSetupCount}/{totalSetupCount}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-[#C9C9C2] bg-white px-3 text-[12.5px] font-medium text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Refresh
          </button>
          <Link
            href="/app/s06-invoice"
            className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-[#C9C9C2] bg-white px-3 text-[12.5px] font-medium text-[#141517] hover:bg-[#FAFAF8]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            New invoice
          </Link>
          <Link
            href="/app/p02-receive"
            className="inline-flex h-8 items-center gap-1.5 rounded-[5px] bg-[#0F4C81] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#0B3A63]"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" strokeWidth={1.75} />
            Receive stock
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        <>
          {/* Single Unified Hairline-Divided KPI Ledger Strip */}
          <div className="grid grid-cols-2 divide-y divide-[#E2E2DD] rounded-[6px] border border-[#E2E2DD] bg-white sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
            <Link href="/app/r02-value" className="block p-4 transition-colors hover:bg-[#FAFAF8]">
              <p className="text-[11.5px] font-medium text-[#5A5F66]">Inventory value</p>
              <p className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[#141517] tabular-nums">
                {formatInr(data.kpis.inventoryValue)}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5F66]">
                {data.kpis.activeStockedSkus} active SKUs
              </p>
            </Link>
            <Link href="/app/i01-balances" className="block p-4 transition-colors hover:bg-[#FAFAF8]">
              <p className="text-[11.5px] font-medium text-[#5A5F66]">Available qty</p>
              <p className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[#145A32] tabular-nums">
                {formatQtyDisplay(data.kpis.availableQty)}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5F66]">
                {formatQtyDisplay(data.kpis.reservedQty)} reserved
              </p>
            </Link>
            <Link href="/app/i09-reorder" className="block p-4 transition-colors hover:bg-[#FAFAF8]">
              <p className="text-[11.5px] font-medium text-[#5A5F66]">Low / Out of stock</p>
              <p className={`mt-1 text-[20px] font-bold tracking-[-0.02em] tabular-nums ${data.kpis.outOfStockCount > 0 ? "text-[#B42318]" : data.kpis.lowStockCount > 0 ? "text-[#9A5B00]" : "text-[#141517]"}`}>
                {data.kpis.lowStockCount} / {data.kpis.outOfStockCount}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5F66]">Needs reorder</p>
            </Link>
            <Link href="/app/p01-order" className="block p-4 transition-colors hover:bg-[#FAFAF8]">
              <p className="text-[11.5px] font-medium text-[#5A5F66]">Open POs</p>
              <p className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[#141517] tabular-nums">
                {data.kpis.pendingPurchaseOrders}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5F66]">Awaiting receipt</p>
            </Link>
            <Link href="/app/s02-order" className="block p-4 transition-colors hover:bg-[#FAFAF8]">
              <p className="text-[11.5px] font-medium text-[#5A5F66]">Open SOs</p>
              <p className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[#141517] tabular-nums">
                {data.kpis.pendingSalesOrders}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5F66]">Awaiting dispatch</p>
            </Link>
          </div>

          {/* Primary 2-Column Workspace: Main Sheet (2fr) + Action Rail (1fr) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {/* Left Main Column */}
            <div className="min-w-0 space-y-4">
              {/* 14-Day Stock Value Movement */}
              <section className="rounded-[6px] border border-[#E2E2DD] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEC] px-4 py-3">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#141517]">
                      Daily movement (14 days)
                    </h2>
                    <p className="text-[12px] text-[#5A5F66] tabular-nums">
                      Inward {formatInr(totalInward)} · Outward {formatInr(totalOutward)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11.5px] font-medium text-[#5A5F66]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-[2px] bg-[#0F4C81]" />
                      Inward
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-[2px] bg-[#B4BDC6]" />
                      Outward
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  {chartData.length === 0 ? (
                    <EmptyState
                      title="No movements yet"
                      description="Record your first receipt or invoice to see daily movement."
                      action={
                        <Link
                          href="/app/m01-item"
                          className="inline-flex h-8 items-center rounded-[5px] bg-[#0F4C81] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#0B3A63]"
                        >
                          Add item
                        </Link>
                      }
                    />
                  ) : (
                    <div className="h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} barGap={2}>
                          <CartesianGrid stroke="#EFEFEC" vertical={false} />
                          <XAxis
                            dataKey="day"
                            tick={{ fontSize: 11, fill: "#5A5F66" }}
                            axisLine={{ stroke: "#E2E2DD" }}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: "#5A5F66" }}
                            axisLine={false}
                            tickLine={false}
                            width={52}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#16181D",
                              border: "none",
                              borderRadius: "4px",
                              color: "#FFFFFF",
                              fontSize: "12px",
                            }}
                            labelStyle={{ color: "#9BA3AE", marginBottom: 2 }}
                          />
                          <Bar dataKey="Inward" fill="#0F4C81" radius={[2, 2, 0, 0]} maxBarSize={20} />
                          <Bar dataKey="Outward" fill="#B4BDC6" radius={[2, 2, 0, 0]} maxBarSize={20} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </section>

              {/* Recent Documents as a Real Ledger Table */}
              <section className="rounded-[6px] border border-[#E2E2DD] bg-white overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#EFEFEC] px-4 py-3">
                  <h2 className="text-[14px] font-semibold text-[#141517]">
                    Recent documents
                  </h2>
                  <Link
                    href="/app/i02-history"
                    className="text-[12px] font-medium text-[#0F4C81] hover:underline"
                  >
                    View ledger
                  </Link>
                </div>
                {data.recentDocuments.length === 0 ? (
                  <p className="px-4 py-8 text-center text-[13px] text-[#5A5F66]">
                    No documents posted yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5A5F66]">
                        <tr>
                          <th className="px-4 py-2">Document</th>
                          <th className="px-4 py-2">Type</th>
                          <th className="px-4 py-2">Party</th>
                          <th className="px-4 py-2">Date</th>
                          <th className="px-4 py-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEFEC]">
                        {data.recentDocuments.map((doc) => (
                          <tr key={doc.id} className="hover:bg-[#FAFAF8]">
                            <td className="px-4 py-2.5 font-mono text-[12px] font-semibold text-[#141517]">
                              {doc.number ?? "—"}
                            </td>
                            <td className="px-4 py-2.5 text-[#5A5F66]">
                              {DOC_LABELS[doc.kind] ?? doc.kind}
                            </td>
                            <td className="px-4 py-2.5 text-[#22252A]">
                              {doc.party_name ?? "—"}
                            </td>
                            <td className="px-4 py-2.5 text-[#5A5F66] tabular-nums">
                              {doc.business_date}
                            </td>
                            <td className="px-4 py-2.5 text-right">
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
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            {/* Right Docked Operational Rail */}
            <div className="min-w-0 space-y-4">
              <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-4">
                <h2 className="border-b border-[#EFEFEC] pb-2.5 text-[14px] font-semibold text-[#141517]">
                  Pending actions
                </h2>
                <div className="mt-1 divide-y divide-[#EFEFEC]">
                  <ActionQueueTile
                    label="Out of stock"
                    hint="Zero sellable quantity"
                    count={data.kpis.outOfStockCount}
                    href="/app/i09-reorder"
                    tone={data.kpis.outOfStockCount > 0 ? "red" : "neutral"}
                  />
                  <ActionQueueTile
                    label="Low stock"
                    hint="Below reorder threshold"
                    count={data.kpis.lowStockCount}
                    href="/app/i09-reorder"
                    tone={data.kpis.lowStockCount > 0 ? "copper" : "neutral"}
                  />
                  <ActionQueueTile
                    label="Pending purchase orders"
                    hint="Waiting for receipt"
                    count={data.kpis.pendingPurchaseOrders}
                    href="/app/p01-order"
                    tone="neutral"
                  />
                  <ActionQueueTile
                    label="Pending sales orders"
                    hint="Waiting for dispatch"
                    count={data.kpis.pendingSalesOrders}
                    href="/app/s02-order"
                    tone="neutral"
                  />
                  <ActionQueueTile
                    label="Open job work"
                    hint="Held at vendor"
                    count={data.kpis.pendingJobWork}
                    href="/app/j03-settlement"
                    tone={data.kpis.pendingJobWork > 0 ? "copper" : "neutral"}
                  />
                  <ActionQueueTile
                    label="Overdue tools"
                    hint="Past check-in date"
                    count={data.kpis.overdueToolReturns}
                    href="/app/t03-checkin"
                    tone={data.kpis.overdueToolReturns > 0 ? "red" : "neutral"}
                  />
                </div>
              </section>

              <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-4">
                <div className="mb-3 flex items-baseline justify-between border-b border-[#EFEFEC] pb-2.5">
                  <h2 className="text-[14px] font-semibold text-[#141517]">
                    Stock breakdown
                  </h2>
                  <Link
                    href="/app/i01-balances"
                    className="text-[12px] font-medium text-[#0F4C81] hover:underline"
                  >
                    Details
                  </Link>
                </div>
                <SegmentedMeter
                  segments={[
                    {
                      label: "Available",
                      value: Number(data.kpis.availableQty),
                      displayValue: formatQtyDisplay(data.kpis.availableQty),
                      color: "#0F4C81",
                    },
                    {
                      label: "Reserved",
                      value: Number(data.kpis.reservedQty),
                      displayValue: formatQtyDisplay(data.kpis.reservedQty),
                      color: "#527DA0",
                    },
                    {
                      label: "QC Hold",
                      value: Number(data.kpis.holdQty),
                      displayValue: formatQtyDisplay(data.kpis.holdQty),
                      color: "#9A5B00",
                    },
                    {
                      label: "In-Transit",
                      value: Number(data.kpis.transitQty),
                      displayValue: formatQtyDisplay(data.kpis.transitQty),
                      color: "#8A9099",
                    },
                    {
                      label: "Job Work",
                      value: Number(data.kpis.vendorHeldQty),
                      displayValue: formatQtyDisplay(data.kpis.vendorHeldQty),
                      color: "#B42318",
                    },
                  ]}
                />
              </section>

              {/* Team Activity Monitoring */}
              <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-4">
                <div className="mb-2.5 flex items-baseline justify-between border-b border-[#EFEFEC] pb-2">
                  <h2 className="text-[14px] font-semibold text-[#141517]">
                    Team activity
                  </h2>
                  <Link
                    href="/app/m10-people"
                    className="text-[12px] font-medium text-[#0F4C81] hover:underline"
                  >
                    Manage team
                  </Link>
                </div>
                {teamActivity.length === 0 ? (
                  <p className="text-[12px] text-[#5A5F66]">No recent team activity.</p>
                ) : (
                  <ul className="divide-y divide-[#EFEFEC] text-[12px]">
                    {teamActivity.map((a) => (
                      <li key={a.id} className="py-2">
                        <p className="text-[#141517]">
                          <strong className="font-semibold">{a.actor_name}</strong>{" "}
                          <span className="text-[#4B5057]">{a.action.replace(/[._]/g, " ")}</span>
                        </p>
                        {a.reason && (
                          <p className="truncate text-[11px] text-[#5A5F66]">{a.reason}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Quick Links List */}
              <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-4">
                <h2 className="border-b border-[#EFEFEC] pb-2.5 text-[14px] font-semibold text-[#141517]">
                  Quick entry
                </h2>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[
                    { label: "Receive (GRN)", href: "/app/p02-receive" },
                    { label: "Sales invoice", href: "/app/s06-invoice" },
                    { label: "Issue material", href: "/app/i04-issue" },
                    { label: "Stock transfer", href: "/app/i05-transfer" },
                    { label: "Physical count", href: "/app/i07-count" },
                    { label: "Record payment", href: "/app/f01-settlement" },
                  ].map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      className="flex h-8 items-center justify-center rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 text-[12px] font-medium text-[#22252A] hover:border-[#C9C9C2] hover:bg-white hover:text-[#0F4C81]"
                    >
                      {q.label}
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </>
      ) : null}

      <SetupGuideModal
        open={guideOpen}
        onClose={closeGuide}
        version={checklistVersion}
        saving={checklistSaving}
        onToggleSkip={toggleChecklistSkip}
        {...(checklistTasks ? { tasks: checklistTasks } : {})}
      />
    </div>
  );
}
