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
  IndianRupee,
  PackageCheck,
  AlertTriangle,
  ClipboardList,
  Truck,
  Handshake,
  Timer,
  BarChart3,
  CheckSquare,
  Compass,
} from "lucide-react";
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
  PageHeader,
  MetricCard,
  IconBadge,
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
  const toast = useToast();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [checklistTasks, setChecklistTasks] = useState<SetupChecklistTask[] | undefined>(undefined);
  const [checklistVersion, setChecklistVersion] = useState<string | null>(null);
  const [checklistSaving, setChecklistSaving] = useState(false);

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
        if (hasPending && !dismissed) {
          setGuideOpen(true);
        }
      }
    } catch {
      // Non-blocking: dashboard still renders if checklist lookup fails
    }
  }, []);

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
    void loadChecklist(true);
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

  return (
    <div className="space-y-6">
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
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
              Refresh
            </button>
            <Link
              href="/app/p02-receive"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
            >
              <ArrowDownToLine className="h-4 w-4" strokeWidth={1.75} />
              Receive purchase
            </Link>
          </>
        }
      />

      {/* Setup Checklist & Step-by-Step Guide Modal Trigger */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 text-[14px] font-semibold text-[#0057A8] hover:bg-[#DBEAFE] cursor-pointer"
        >
          <Compass className="h-4 w-4" strokeWidth={1.75} />
          <span>Step-by-step setup guide</span>
          {totalSetupCount > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                hasPendingSetup
                  ? "bg-[#0057A8] text-white"
                  : "bg-[#ECFDF5] text-[#11664D] ring-1 ring-[#A7F3D0]"
              }`}
            >
              {completedSetupCount}/{totalSetupCount}
            </span>
          )}
        </button>
        <Link
          href="/app/a04-checklist"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          <CheckSquare className="h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
          Setup checklist
        </Link>
      </div>

      {/* Primary Workflow Shortcuts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/app/p02-receive"
          className="ds-card-interactive flex items-center gap-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)]"
        >
          <IconBadge tone="blue" size="lg">
            <ArrowDownToLine className="h-5 w-5" strokeWidth={1.75} />
          </IconBadge>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#0F172A]">Receive Purchase</p>
            <p className="text-[12px] font-semibold text-[#64748B]">GRN · P02</p>
          </div>
        </Link>
        <Link
          href="/app/s06-invoice"
          className="ds-card-interactive flex items-center gap-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)]"
        >
          <IconBadge tone="emerald" size="lg">
            <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
          </IconBadge>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#0F172A]">Sell Now</p>
            <p className="text-[12px] font-semibold text-[#64748B]">Dispatch & Invoice · S06</p>
          </div>
        </Link>
        <Link
          href="/app/i04-issue"
          className="ds-card-interactive flex items-center gap-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)]"
        >
          <IconBadge tone="amber" size="lg">
            <ArrowUpFromLine className="h-5 w-5" strokeWidth={1.75} />
          </IconBadge>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#0F172A]">Issue Material</p>
            <p className="text-[12px] font-semibold text-[#64748B]">Consume or Custody · I04</p>
          </div>
        </Link>
        <Link
          href="/app/a06-quick"
          className="ds-card-interactive flex items-center gap-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)]"
        >
          <IconBadge tone="indigo" size="lg">
            <Wrench className="h-5 w-5" strokeWidth={1.75} />
          </IconBadge>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#0F172A]">Quick Entry</p>
            <p className="text-[12px] font-semibold text-[#64748B]">Offline Queue · A06</p>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total inventory value"
              value={formatInr(data.kpis.inventoryValue)}
              hint={`${data.kpis.activeStockedSkus} stocked SKUs`}
              tone="primary"
              href="/app/r02-value"
              icon={<IndianRupee className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="Available stock (base units)"
              value={formatQtyDisplay(data.kpis.availableQty)}
              hint={`Reserved: ${formatQtyDisplay(data.kpis.reservedQty)} · Hold: ${formatQtyDisplay(data.kpis.holdQty)}`}
              tone="success"
              href="/app/i01-balances"
              icon={<PackageCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="Low / Out of stock"
              value={`${data.kpis.lowStockCount} / ${data.kpis.outOfStockCount}`}
              hint="Below reorder / zero owned"
              tone={
                data.kpis.lowStockCount > 0 || data.kpis.outOfStockCount > 0
                  ? "warning"
                  : "default"
              }
              href="/app/i09-reorder"
              icon={<AlertTriangle className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="Pending POs / SOs"
              value={`${data.kpis.pendingPurchaseOrders} / ${data.kpis.pendingSalesOrders}`}
              hint="Open confirmed or partial"
              href="/app/p01-order"
              icon={<ClipboardList className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="In-transit stock"
              value={formatQtyDisplay(data.kpis.transitQty)}
              hint="Between warehouses"
              href="/app/i05-transfer"
              icon={<Truck className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="Vendor-held / Job work"
              value={`${formatQtyDisplay(data.kpis.vendorHeldQty)}`}
              hint={`${data.kpis.pendingJobWork} open challans`}
              href="/app/j03-settlement"
              icon={<Handshake className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="Overdue tool returns"
              value={data.kpis.overdueToolReturns}
              hint="Past expected return date"
              tone={data.kpis.overdueToolReturns > 0 ? "danger" : "default"}
              href="/app/t03-checkin"
              icon={<Timer className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
            <MetricCard
              label="Reports & audit"
              value="R01"
              hint="Valuation, margin & trace"
              href="/app/r01-reports"
              icon={<BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            {/* Inward vs Outward Trend */}
            <section className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="type-subheading">
                  Stock inward vs outward value (14 days)
                </h2>
                <Link
                  href="/app/r02-value"
                  className="text-[13px] font-bold text-[#0057A8] hover:text-[#005097] hover:underline"
                >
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
                      className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
                    >
                      Add first item
                    </Link>
                  }
                />
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="day"
                        tick={{ fontSize: 12, fill: "#64748B", fontWeight: 600 }}
                        axisLine={{ stroke: "#E2E8F0" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: "#64748B", fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #E2E8F0",
                          borderRadius: "14px",
                          boxShadow: "0 10px 24px -8px rgba(15,23,42,0.12)",
                          fontSize: "13px",
                          fontWeight: 600,
                        }}
                      />
                      <Bar dataKey="Inward" fill="#11664D" radius={[6, 6, 0, 0]} maxBarSize={48} />
                      <Bar dataKey="Outward" fill="#0057A8" radius={[6, 6, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Recent Transactions */}
            <section className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="type-subheading">Recent transactions</h2>
                <Link
                  href="/app/i02-history"
                  className="text-[13px] font-bold text-[#0057A8] hover:text-[#005097] hover:underline"
                >
                  Ledger
                </Link>
              </div>
              {data.recentDocuments.length === 0 ? (
                <div className="rounded-[16px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-[14px] font-medium text-[#64748B]">
                  No posted documents yet. Your stock journal will appear here as transactions are
                  confirmed.
                </div>
              ) : (
                <ul className="divide-y divide-[#E2E8F0]">
                  {data.recentDocuments.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-3 py-3 text-[14px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#0F172A]">
                          {doc.number ?? doc.kind}
                        </p>
                        <p className="truncate text-[12px] font-medium text-[#64748B]">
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
            </section>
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
