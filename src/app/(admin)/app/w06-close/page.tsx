"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { SectionTabBar, WORK_ORDER_TABS } from "@/components/ui/section-tab-bar";
import { useToast } from "@/components/toast-provider";

interface Run { id: string; order_number: string; output_name: string; state: string; produced_qty: string; wip_balance: string }

export default function WorkClosurePage() {
  const toast = useToast();
  const [runs, setRuns] = useState<Run[]>([]);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/production");
    const j = (await r.json()) as { runs?: Run[] };
    setRuns(j.runs ?? []);
  }, []);

  useScheduledLoad(load);

  async function closeRun(runId: string) {
    const res = await fetch("/api/v1/production", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "close", runId }) });
    const j = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok || !j.ok) { toast.error("Cannot close run", j.message); return; }
    toast.success("Work order closed cleanly");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="W06" title="Scrap & work order closure" subtitle="Work orders can only close once residual WIP equals zero." offlineMode="Online" />
      <SectionTabBar tabs={WORK_ORDER_TABS} ariaLabel="Work order workflow" />
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">WO</th><th className="px-5 py-3.5">Output</th><th className="px-5 py-3.5 text-right">Produced</th><th className="px-5 py-3.5 text-right">WIP Residual</th><th className="px-5 py-3.5">State</th><th className="px-5 py-3.5"></th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {runs.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No work orders yet.</td></tr> : runs.map((r) => (
              <tr key={r.id} className="hover:bg-[#FAFAF8] transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px]">{r.order_number}</td>
                <td className="px-5 py-3.5 font-medium">{r.output_name}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{r.produced_qty}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatInr(r.wip_balance)}</td>
                <td className="px-5 py-3.5"><StatusPill tone={r.state === "closed" ? "success" : "warning"}>{r.state}</StatusPill></td>
                <td className="px-5 py-3.5 text-right">{r.state !== "closed" && <button type="button" onClick={() => void closeRun(r.id)} className="text-[13px] font-bold text-[#0F4C81] hover:text-[#0B3A63] hover:underline cursor-pointer">Close work order</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
