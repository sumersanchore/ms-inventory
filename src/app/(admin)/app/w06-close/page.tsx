"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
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
    <div className="space-y-5">
      <PageHeader screenId="W06" title="Scrap & work order closure" subtitle="Work orders can only close once residual WIP equals zero." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">WO</th><th className="px-4 py-2.5">Output</th><th className="px-4 py-2.5 text-right">Produced</th><th className="px-4 py-2.5 text-right">WIP Residual</th><th className="px-4 py-2.5">State</th><th className="px-4 py-2.5"></th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {runs.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[#526579]">No work orders yet.</td></tr> : runs.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 font-mono text-[12px]">{r.order_number}</td>
                <td className="px-4 py-2.5 font-medium">{r.output_name}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.produced_qty}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatInr(r.wip_balance)}</td>
                <td className="px-4 py-2.5"><StatusPill tone={r.state === "closed" ? "success" : "warning"}>{r.state}</StatusPill></td>
                <td className="px-4 py-2.5 text-right">{r.state !== "closed" && <button type="button" onClick={() => void closeRun(r.id)} className="text-[12px] font-medium text-[#0859B6] hover:underline">Close work order</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
