"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface KeyRow { id: string; mode: string; code: string; expires_on: string | null; blocked: boolean; sku: string; item_name: string; total_qty: string }
interface RecallRow { id: string; action: string; reason: string; code: string; sku: string; item_name: string; created_at: string }

export default function LotTracePage() {
  const toast = useToast();
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [recalls, setRecalls] = useState<RecallRow[]>([]);
  const [code, setCode] = useState("");
  const [reason, setReason] = useState("Quality inspection hold");

  const load = useCallback(async () => {
    const r = await fetch(`/api/v1/trace?code=${encodeURIComponent(code)}`);
    const j = (await r.json()) as { keys?: KeyRow[]; recalls?: RecallRow[] };
    setKeys(j.keys ?? []);
    setRecalls(j.recalls ?? []);
  }, [code]);

  useScheduledLoad(load);

  async function act(keyId: string, action: "hold" | "recall" | "release") {
    const res = await fetch("/api/v1/trace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keyId, action, reason }) });
    if (!res.ok) { toast.error("Action failed"); return; }
    toast.success(`Lot/serial ${action} recorded`);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="I08" title="Lot & serial trace" subtitle="Search tracked batches or serial numbers and apply online recall/hold decisions." offlineMode="Cached" />
      <div className="flex flex-wrap gap-3">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Search batch/serial/SKU..." className="ds-control w-full sm:w-64 text-[14px]" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Hold/recall reason" className="ds-control flex-1 min-w-[200px] text-[14px]" />
      </div>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr><th className="px-5 py-3.5">Code</th><th className="px-5 py-3.5">Item</th><th className="px-5 py-3.5">Mode</th><th className="px-5 py-3.5 text-right">Qty</th><th className="px-5 py-3.5">Status</th><th className="px-5 py-3.5 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {keys.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No lot or serial keys recorded yet.</td></tr> : keys.map((k) => (
              <tr key={k.id} className="hover:bg-[#F8FAFC] transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px] font-medium">{k.code}</td>
                <td className="px-5 py-3.5">{k.item_name}</td>
                <td className="px-5 py-3.5">{k.mode}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(k.total_qty)}</td>
                <td className="px-5 py-3.5"><StatusPill tone={k.blocked ? "danger" : "success"}>{k.blocked ? "Held / Blocked" : "Active"}</StatusPill></td>
                <td className="px-5 py-3.5 text-right">
                  {k.blocked ? (
                    <button type="button" onClick={() => void act(k.id, "release")} className="text-[13px] font-bold text-[#11664D] hover:underline cursor-pointer">Release</button>
                  ) : (
                    <button type="button" onClick={() => void act(k.id, "hold")} className="text-[13px] font-bold text-[#D32F2F] hover:text-[#B71C1C] hover:underline cursor-pointer">Place on hold</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {recalls.length > 0 && (
        <div className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)]">
          <h2 className="mb-2 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">Hold & recall history</h2>
          <ul className="divide-y divide-[#E2E8F0] text-[13px]">
            {recalls.map((rc) => (
              <li key={rc.id} className="flex justify-between py-2">
                <span><strong>{rc.code}</strong> ({rc.item_name}) — {rc.action}: {rc.reason}</span>
                <span className="text-[12px] text-[#64748B]">{new Date(rc.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
