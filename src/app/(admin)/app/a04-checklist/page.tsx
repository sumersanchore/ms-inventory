"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight, SkipForward } from "lucide-react";
import { PageHeader, LoadingSkeleton, ErrorState } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface ChecklistTask {
  key: string;
  label: string;
  done: boolean;
  skipped: boolean;
  href: string;
  required: boolean;
}

export default function SetupChecklistPage() {
  const toast = useToast();
  const [tasks, setTasks] = useState<ChecklistTask[]>([]);
  const [version, setVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/onboarding/checklist");
      const data = (await res.json()) as { ok?: boolean; tasks?: ChecklistTask[]; version?: string; message?: string };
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

  async function toggleSkip(task: ChecklistTask) {
    if (!version) return;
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
    }
  }

  const completed = tasks.filter((t) => t.done).length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        screenId="A04"
        title="Setup checklist"
        subtitle="Completion is derived automatically from your real PostgreSQL records."
        offlineMode="Online"
        actions={
          <Link
            href="/app/a05-overview"
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white hover:bg-[#064B9A]"
          >
            Go to Dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <div className="space-y-4">
          <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-[#172B40]">Progress</span>
              <span className="tabular-nums text-[#526579]">
                {completed} of {tasks.length} completed
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-[#11664D] transition-all"
                style={{ width: `${tasks.length ? (completed / tasks.length) * 100 : 0}%` }}
              />
            </div>
          </div>

          <ul className="divide-y divide-[#E1E7EF] rounded-[6px] border border-[#E1E7EF] bg-white">
            {tasks.map((task) => (
              <li key={task.key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  {task.done ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#11664D]" />
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#526579]/50" />
                  )}
                  <div>
                    <p className={`text-[14px] font-medium ${task.done ? "text-[#11664D]" : "text-[#172B40]"}`}>
                      {task.label}
                    </p>
                    <p className="text-[12px] text-[#526579]">
                      {task.done ? "Completed" : task.skipped ? "Skipped — can resume anytime" : task.required ? "Recommended first step" : "Optional"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!task.done && !task.required && (
                    <button
                      type="button"
                      onClick={() => void toggleSkip(task)}
                      className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#E1E7EF] px-2.5 text-[12px] text-[#526579] hover:bg-slate-50"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      {task.skipped ? "Restore" : "Skip"}
                    </button>
                  )}
                  <Link
                    href={task.href}
                    className="inline-flex h-8 items-center gap-1 rounded-[6px] bg-[#EBF3FC] px-3 text-[12px] font-medium text-[#0859B6] hover:bg-blue-100"
                  >
                    {task.done ? "Review" : "Open"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/app/m11-import" className="rounded-[6px] border border-[#E1E7EF] bg-white p-4 hover:border-[#0859B6]">
              <h3 className="text-[14px] font-medium text-[#172B40]">Import from CSV</h3>
              <p className="mt-1 text-[12px] text-[#526579]">Migrate items, contacts, or opening quantities via M11.</p>
            </Link>
            <Link href="/app/a06-quick" className="rounded-[6px] border border-[#E1E7EF] bg-white p-4 hover:border-[#0859B6]">
              <h3 className="text-[14px] font-medium text-[#172B40]">Try Quick Entry</h3>
              <p className="mt-1 text-[12px] text-[#526579]">Fast stock receipts, issues, purchases, or sales from A06.</p>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
