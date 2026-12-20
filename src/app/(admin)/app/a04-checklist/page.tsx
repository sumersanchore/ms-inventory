"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight, SkipForward, Compass } from "lucide-react";
import { PageHeader, LoadingSkeleton, ErrorState, IconBadge } from "@/components/primitives";
import { SetupGuideModal, type SetupChecklistTask } from "@/components/setup-guide-modal";
import { useToast } from "@/components/toast-provider";

export default function SetupChecklistPage() {
  const toast = useToast();
  const [tasks, setTasks] = useState<SetupChecklistTask[]>([]);
  const [version, setVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStepKey, setGuideStepKey] = useState<string | undefined>(undefined);

  const load = useCallback(async () => {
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
        setError(data.message ?? "Could not load checklist.");
        return;
      }
      setTasks(data.tasks ?? []);
      setVersion(data.version ?? null);
    } catch {
      setError("Network error while loading checklist.");
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  async function toggleSkip(task: SetupChecklistTask) {
    if (!version || saving) return;
    setSaving(true);
    const action = task.skipped ? { unskipTask: task.key } : { skipTask: task.key };
    try {
      const res = await fetch("/api/v1/onboarding/checklist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...action, version }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        toast.error(data.message ?? "The checklist could not be updated.");
        if (res.status === 409) await load();
        return;
      }
      toast.info(task.skipped ? "Task restored" : "Task skipped");
      await load();
    } catch {
      toast.error("Reconnect to update the checklist.");
    } finally {
      setSaving(false);
    }
  }

  const completed = tasks.filter((t) => t.done).length;
  const nextTask = tasks.find((t) => !t.done && !t.skipped);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        screenId="A04"
        title="Setup checklist"
        subtitle="Add items manually or import a spreadsheet. Follow every step in the guided modal."
        offlineMode="Online"
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setGuideStepKey(nextTask?.key);
                setGuideOpen(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 text-[14px] font-semibold text-[#0057A8] hover:bg-[#DBEAFE] cursor-pointer"
            >
              <Compass className="h-4 w-4" strokeWidth={1.75} />
              Step-by-step guide
            </button>
            <Link
              href="/app/a05-overview"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <div className="space-y-5">
          {/* Guided Setup Banner */}
          <div className="flex flex-col gap-4 rounded-[20px] border border-[#BFDBFE] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <IconBadge tone="blue" size="lg">
                <Compass className="h-5 w-5" strokeWidth={1.75} />
              </IconBadge>
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#0057A8]">
                  Guided Setup Modal
                </p>
                <p className="mt-0.5 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  {nextTask
                    ? `Next step: ${nextTask.label}`
                    : "All setup steps are completed or skipped"}
                </p>
                <p className="mt-0.5 text-[13px] font-medium text-[#64748B]">
                  {completed} of {tasks.length} steps completed — open the modal for instructions on every setup screen.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setGuideStepKey(nextTask?.key);
                setGuideOpen(true);
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
            >
              Launch guide
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Progress */}
          <div className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-bold text-[#0F172A]">Progress</span>
              <span className="font-bold text-[#64748B] tabular-nums">
                {completed} of {tasks.length} completed
              </span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#F1F5F9]">
              <div
                className="h-full rounded-full bg-[#11664D] transition-all duration-300"
                style={{ width: `${tasks.length ? (completed / tasks.length) * 100 : 0}%` }}
              />
            </div>
          </div>

          <ul className="divide-y divide-[#E2E8F0] overflow-hidden rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-card)]">
            {tasks.map((task, idx) => (
              <li
                key={task.key}
                className="flex flex-col gap-3.5 p-5 transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between sm:gap-5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                  {task.done ? (
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#11664D] sm:mt-0"
                      strokeWidth={2}
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#CBD5E1] sm:mt-0"
                      strokeWidth={2}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-start gap-2.5 sm:items-center">
                      <span
                        className={`inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold tabular-nums ${
                          task.done
                            ? "bg-[#ECFDF5] text-[#11664D] ring-1 ring-[#A7F3D0]"
                            : "bg-[#F1F5F9] text-[#475569] ring-1 ring-[#E2E8F0]"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={`min-w-0 text-[15px] font-bold leading-snug ${
                          task.done ? "text-[#11664D]" : "text-[#0F172A]"
                        }`}
                      >
                        {task.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-[#64748B]">
                      {task.done
                        ? "Completed"
                        : task.skipped
                          ? "Skipped — can resume anytime"
                          : task.required
                            ? "Recommended first step"
                            : "Optional"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap sm:justify-end">
                  {!task.done && !task.required && (
                    <button
                      type="button"
                      disabled={saving}
                      aria-label={`${task.skipped ? "Restore" : "Skip"}: ${task.label}`}
                      onClick={() => void toggleSkip(task)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50 cursor-pointer sm:min-w-[96px]"
                    >
                      <SkipForward className="h-4 w-4" strokeWidth={1.75} />
                      {task.skipped ? "Restore" : "Skip"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setGuideStepKey(task.key);
                      setGuideOpen(true);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer sm:min-w-[78px]"
                  >
                    Guide
                  </button>
                  <Link
                    href={task.href}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 text-[13px] font-semibold text-[#0057A8] hover:bg-[#DBEAFE] sm:min-w-[108px]"
                  >
                    {task.done ? "Review" : "Open"}
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          <Link
            href="/app/a06-quick"
            className="ds-card-interactive block rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)]"
          >
            <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Try Quick Entry
            </h3>
            <p className="mt-1 text-[14px] font-medium text-[#64748B]">
              Fast stock receipts, issues, purchases, or sales from A06.
            </p>
          </Link>
        </div>
      )}

      <SetupGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        tasks={tasks}
        version={version}
        saving={saving}
        onToggleSkip={toggleSkip}
        {...(guideStepKey ? { initialStepKey: guideStepKey } : {})}
      />
    </div>
  );
}
