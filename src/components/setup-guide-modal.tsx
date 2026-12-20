"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Compass,
  FileSpreadsheet,
  Package,
  ReceiptText,
  Scale,
  SkipForward,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { IconBadge, StatusPill, type PastelTone } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

export interface SetupChecklistTask {
  key: string;
  label: string;
  done: boolean;
  skipped: boolean;
  href: string;
  required: boolean;
}

interface StepGuideMeta {
  screenId: string;
  shortTitle: string;
  tone: PastelTone;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  summary: string;
  steps: string[];
  tip: string;
  ctaLabel: string;
}

export const SETUP_STEP_GUIDES: Record<string, StepGuideMeta> = {
  warehouse: {
    screenId: "M07",
    shortTitle: "Warehouse & bins",
    tone: "blue",
    icon: Warehouse,
    summary:
      "Confirm your main warehouse and its Sellable and Inspection Hold bins before receiving stock.",
    steps: [
      "Open Warehouses & Bins (M07) and verify your primary warehouse code and name.",
      "Confirm a Sellable bin exists for ready-to-use stock and a Hold bin exists for incoming checks.",
      "Add any extra racks, bays, or a second warehouse if you track stock across multiple rooms.",
    ],
    tip: "Every stock balance is stored per bin so sellable, hold, transit, and custody never mix.",
    ctaLabel: "Open Warehouses & Bins",
  },
  items: {
    screenId: "M01",
    shortTitle: "Add first item",
    tone: "emerald",
    icon: Package,
    summary:
      "Create your first SKU with its base unit of measure and lot/serial tracking mode.",
    steps: [
      "Enter a unique SKU code and descriptive item name (for example MS-ROD-12 · Mild Steel Rod).",
      "Choose the item type (raw material, finished, consumable, tool, or service) and base unit (kg, nos, m, etc.).",
      "Set tracking to None, Lot/Batch, or Serial — tracking locks after the first stock movement.",
    ],
    tip: "Need extra units like box-to-piece conversions? Configure them later in Units & Conversion (M06).",
    ctaLabel: "Add First Item",
  },
  import: {
    screenId: "M11",
    shortTitle: "Import spreadsheet",
    tone: "indigo",
    icon: FileSpreadsheet,
    summary:
      "Optional bulk upload for existing items, customers, vendors, employees, or opening stock.",
    steps: [
      "Download the CSV template for Items, Parties, Employees, or Openings (up to 500 rows per file).",
      "Upload your CSV or XLSX file and map each spreadsheet column to its matching field.",
      "Review flagged rows, fix duplicates or missing units, then commit the verified batch.",
    ],
    tip: "If you only have a few items to start with, you can safely skip this step and add them manually.",
    ctaLabel: "Open Import Wizard",
  },
  parties: {
    screenId: "M08",
    shortTitle: "Customers & vendors",
    tone: "amber",
    icon: Users,
    summary:
      "Add your regular suppliers, customers, and job-work processors to link orders, bills, and payments.",
    steps: [
      "Enter display name, contact code, phone, and mark Customer and/or Supplier roles.",
      "Set GST registration status (GSTIN if registered) so invoices and bills calculate tax accurately.",
      "Add billing/shipping addresses and optional credit days or credit limits.",
    ],
    tip: "Both Sales > Customers and Purchases > Vendors open this unified contact register.",
    ctaLabel: "Add Customer or Vendor",
  },
  opening: {
    screenId: "M12",
    shortTitle: "Opening balances",
    tone: "blue",
    icon: Scale,
    summary:
      "Bring in your starting physical quantities, valuation cost per base unit, and pending AR/AP dues.",
    steps: [
      "Count your actual physical stock on the cutoff date for each sellable bin.",
      "Enter exact base quantity and unit cost in INR (or upload via the Opening Balances template).",
      "Review the physical and value preview before posting — posted openings seed moving weighted average.",
    ],
    tip: "You can also satisfy this step by posting your first Goods Receipt (P02) or Other Receipt (I03).",
    ctaLabel: "Post Opening Balances",
  },
  tax: {
    screenId: "C03",
    shortTitle: "Tax & numbering",
    tone: "red",
    icon: ReceiptText,
    summary:
      "Review GST registration details and confirm invoice, GRN, PO, and challan number prefixes.",
    steps: [
      "Verify your legal business address, state code, tax status, and GSTIN in Company & Tax (C03).",
      "Check fiscal year start (typically 04-01 in India) and lock-through date rules.",
      "Open Documents (C04) if you want custom prefixes like INV, GRN, PO, or SO.",
    ],
    tip: "Confirming prefixes early avoids confusion on your first printed tax invoice or delivery challan.",
    ctaLabel: "Review Company & Tax",
  },
};

export function SetupGuideModal({
  open,
  onClose,
  initialStepKey,
  tasks: externalTasks,
  version: externalVersion,
  onToggleSkip,
  saving: externalSaving,
}: {
  open: boolean;
  onClose: () => void;
  initialStepKey?: string;
  tasks?: SetupChecklistTask[];
  version?: string | null;
  onToggleSkip?: (task: SetupChecklistTask) => Promise<void> | void;
  saving?: boolean;
}) {
  const toast = useToast();
  const [internalTasks, setInternalTasks] = useState<SetupChecklistTask[]>([]);
  const [internalVersion, setInternalVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [internalSaving, setInternalSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const tasks = externalTasks ?? internalTasks;
  const version = externalVersion !== undefined ? externalVersion : internalVersion;
  const saving = externalSaving ?? internalSaving;

  const loadChecklist = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/onboarding/checklist");
      const data = (await res.json()) as {
        ok?: boolean;
        tasks?: SetupChecklistTask[];
        version?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not load setup steps.");
        return;
      }
      setInternalTasks(data.tasks ?? []);
      setInternalVersion(data.version ?? null);
    } catch {
      setError("Network error while loading setup steps.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || externalTasks) return;
    const timer = window.setTimeout(() => {
      void loadChecklist();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, externalTasks, loadChecklist]);

  useEffect(() => {
    if (!open || tasks.length === 0) return;
    const timer = window.setTimeout(() => {
      if (initialStepKey) {
        const idx = tasks.findIndex((t) => t.key === initialStepKey);
        if (idx >= 0) {
          setActiveIndex(idx);
          return;
        }
      }
      const firstPending = tasks.findIndex((t) => !t.done && !t.skipped);
      setActiveIndex(firstPending >= 0 ? firstPending : 0);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, initialStepKey, tasks.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function handleSkip(task: SetupChecklistTask) {
    if (onToggleSkip) {
      await onToggleSkip(task);
      return;
    }
    if (!version || internalSaving) return;
    setInternalSaving(true);
    const action = task.skipped ? { unskipTask: task.key } : { skipTask: task.key };
    try {
      const res = await fetch("/api/v1/onboarding/checklist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...action, version }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        toast.error(data.message ?? "Could not update setup step.");
        if (res.status === 409) await loadChecklist();
        return;
      }
      toast.info(task.skipped ? "Step restored" : "Step skipped");
      await loadChecklist();
    } catch {
      toast.error("Reconnect to update the setup guide.");
    } finally {
      setInternalSaving(false);
    }
  }

  if (!open) return null;

  const safeIdx = Math.min(activeIndex, Math.max(0, tasks.length - 1));
  const activeTask = tasks[safeIdx];
  const meta = activeTask ? SETUP_STEP_GUIDES[activeTask.key] : undefined;
  const completedCount = tasks.filter((t) => t.done).length;
  const percent = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const StepIcon = meta?.icon ?? Compass;

  return (
    <div
      className="animate-ds-fade fixed inset-0 z-[80] flex items-center justify-center bg-[#0F172A]/50 p-3 backdrop-blur-[2px] sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Step-by-step setup guide"
        className="animate-ds-pop flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-popover)] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <IconBadge tone="blue" size="md">
                <Compass className="h-5 w-5" strokeWidth={1.75} />
              </IconBadge>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[19px] font-extrabold tracking-[-0.04em] text-[#0F172A] sm:text-[22px]">
                    Step-by-step setup guide
                  </h2>
                  <StatusPill tone={completedCount === tasks.length && tasks.length > 0 ? "success" : "primary"}>
                    {completedCount}/{tasks.length} done ({percent}%)
                  </StatusPill>
                </div>
                <p className="mt-0.5 text-[13px] font-medium text-[#64748B]">
                  Follow each step in order to prepare your workspace for live stock entries.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close setup guide"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
            <div
              className="h-full rounded-full bg-[#11664D] transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* Modal Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
          {loading ? (
            <div className="space-y-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-[12px] bg-[#F1F5F9]" />
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-[18px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-[14px] font-semibold text-[#B71C1C]"
            >
              {error}
            </div>
          ) : tasks.length === 0 ? (
            <p className="rounded-[18px] border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center text-[14px] font-medium text-[#64748B]">
              No setup steps found.
            </p>
          ) : (
            <div className="grid min-w-0 gap-4 md:grid-cols-12 md:gap-5">
              {/* Stepper Rail */}
              <div className="min-w-0 md:col-span-5">
                <div className="flex gap-2 overflow-x-auto pb-2 md:flex-col md:overflow-visible md:pb-0">
                  {tasks.map((task, idx) => {
                    const stepMeta = SETUP_STEP_GUIDES[task.key];
                    const active = idx === safeIdx;
                    return (
                      <button
                        key={task.key}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`flex shrink-0 items-center gap-3 rounded-[14px] border p-3 text-left transition-all cursor-pointer md:w-full ${
                          active
                            ? "border-[#0057A8] bg-[#EFF6FF] shadow-[0_0_0_1px_rgba(0,87,168,0.18)]"
                            : "border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${
                            task.done
                              ? "bg-[#ECFDF5] text-[#11664D] ring-1 ring-[#A7F3D0]"
                              : active
                                ? "bg-[#0057A8] text-white"
                                : task.skipped
                                  ? "bg-[#FFFBEB] text-[#92400E] ring-1 ring-[#FDE68A]"
                                  : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          {task.done ? (
                            <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-[13px] font-bold ${
                              active
                                ? "text-[#0057A8]"
                                : task.done
                                  ? "text-[#11664D]"
                                  : "text-[#0F172A]"
                            }`}
                          >
                            {stepMeta?.shortTitle ?? task.label}
                          </p>
                          <p className="hidden text-[11px] font-semibold text-[#64748B] md:block">
                            {task.done
                              ? "Completed"
                              : task.skipped
                                ? "Skipped"
                                : task.required
                                  ? "Required"
                                  : "Optional"}
                            {stepMeta ? ` · ${stepMeta.screenId}` : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Step Detail Card */}
              {activeTask && (
                <div className="min-w-0 md:col-span-7">
                  <div className="flex h-full min-w-0 flex-col justify-between rounded-[20px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)] sm:p-6">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <IconBadge tone={meta?.tone ?? "blue"} size="md">
                            <StepIcon className="h-5 w-5" strokeWidth={1.75} />
                          </IconBadge>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
                              Step {safeIdx + 1} of {tasks.length}
                              {meta ? ` · ${meta.screenId}` : ""}
                            </p>
                            <h3 className="text-[18px] font-bold tracking-[-0.03em] text-[#0F172A]">
                              {activeTask.label}
                            </h3>
                          </div>
                        </div>
                        <StatusPill
                          tone={
                            activeTask.done
                              ? "success"
                              : activeTask.skipped
                                ? "warning"
                                : activeTask.required
                                  ? "primary"
                                  : "neutral"
                          }
                        >
                          {activeTask.done
                            ? "Completed"
                            : activeTask.skipped
                              ? "Skipped"
                              : activeTask.required
                                ? "Recommended"
                                : "Optional"}
                        </StatusPill>
                      </div>

                      {meta && (
                        <>
                          <p className="mt-4 text-[14px] font-medium leading-relaxed text-[#475569]">
                            {meta.summary}
                          </p>

                          <ol className="mt-4 space-y-2.5">
                            {meta.steps.map((instruction, i) => (
                              <li
                                key={i}
                                className="flex items-start gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[13px] font-medium leading-relaxed text-[#1E293B]"
                              >
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[11px] font-extrabold text-[#0057A8]">
                                  {i + 1}
                                </span>
                                <span>{instruction}</span>
                              </li>
                            ))}
                          </ol>

                          <p className="mt-4 rounded-[12px] border border-[#BFDBFE]/70 bg-[#EFF6FF] px-3.5 py-2.5 text-[13px] font-medium text-[#0057A8]">
                            <strong>Tip:</strong> {meta.tip}
                          </p>
                        </>
                      )}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#E2E8F0] pt-4">
                      <Link
                        href={activeTask.href}
                        onClick={onClose}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
                      >
                        {activeTask.done ? "Review step" : meta?.ctaLabel ?? "Open step"}
                        <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                      </Link>
                      {!activeTask.done && !activeTask.required && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSkip(activeTask)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50 cursor-pointer"
                        >
                          <SkipForward className="h-4 w-4" strokeWidth={1.75} />
                          {activeTask.skipped ? "Restore step" : "Skip for now"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#FFFFFF] px-5 py-4 sm:px-7">
          <button
            type="button"
            disabled={safeIdx === 0 || tasks.length === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Previous
          </button>

          <span className="hidden items-center gap-1.5 text-[13px] font-bold text-[#64748B] sm:inline-flex">
            <Circle className="h-2.5 w-2.5 fill-[#0057A8] text-[#0057A8]" />
            Step {tasks.length ? safeIdx + 1 : 0} of {tasks.length}
          </span>

          {safeIdx < tasks.length - 1 ? (
            <button
              type="button"
              onClick={() => setActiveIndex((i) => Math.min(tasks.length - 1, i + 1))}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
            >
              Next step
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-[#11664D] px-5 text-[14px] font-semibold text-white hover:opacity-95 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
