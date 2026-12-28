"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight, SkipForward, Compass } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { LoadingSkeleton, ErrorState } from "@/components/primitives";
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
        toast.error(data.message ?? "Could not update checklist.");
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
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="type-page-title">Setup checklist</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setGuideStepKey(nextTask?.key);
              setGuideOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] px-4 text-[14px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
          >
            <Compass className="h-4 w-4" strokeWidth={1.75} />
            Guide
          </button>
          <Link
            href="/app/a05-overview"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63]"
          >
            Go to Dashboard
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <div className="space-y-4">
          <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-4">
            <div className="flex items-center justify-between text-[13px] font-bold">
              <span className="text-[#141517]">Progress</span>
              <span className="text-[#5A5F66] tabular-nums">
                {completed} / {tasks.length}
              </span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#EFEFEC]">
              <div
                className="h-full rounded-full bg-[#0F4C81] transition-all duration-300"
                style={{ width: `${tasks.length ? (completed / tasks.length) * 100 : 0}%` }}
              />
            </div>
          </div>

          <ul className="divide-y divide-[#E2E2DD] overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF]">
            {tasks.map((task) => (
              <li
                key={task.key}
                className="flex flex-col gap-2.5 px-5 py-3.5 transition-colors hover:bg-[#FAFAF8] sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {task.done ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0F4C81]" strokeWidth={2} />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-[#C9C9C2]" strokeWidth={2} />
                  )}
                  <span
                    className={`min-w-0 text-[15px] font-semibold leading-snug ${
                      task.done
                        ? "text-[#0F4C81]"
                        : task.skipped
                          ? "text-[#94A3B8] line-through"
                          : "text-[#141517]"
                    }`}
                  >
                    {task.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                  {!task.done && !task.required && (
                    <button
                      type="button"
                      disabled={saving}
                      aria-label={`${task.skipped ? "Restore" : "Skip"}: ${task.label}`}
                      onClick={() => void toggleSkip(task)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-[#E2E2DD] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#5A5F66] hover:bg-[#FAFAF8] hover:text-[#141517] disabled:opacity-50 cursor-pointer sm:min-w-[88px]"
                    >
                      <SkipForward className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {task.skipped ? "Restore" : "Skip"}
                    </button>
                  )}
                  <Link
                    href={task.href}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-[#C5D6E6] bg-[#EEF3F8] px-3.5 text-[13px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0] sm:min-w-[100px]"
                  >
                    {task.done ? "Review" : "Open"}
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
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
