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
    <div className="space-y-5">
      <PageHeader screenId="I08" title="Lot & serial trace" subtitle="Search tracked batches or serial numbers and apply online recall/hold decisions." offlineMode="Cached" />
      <div className="flex flex-wrap gap-3">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Search batch/serial/SKU..." className="h-10 w-64 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Hold/recall reason" className="h-10 flex-1 min-w-[200px] rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]" />
      </div>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Item</th><th className="px-4 py-2.5">Mode</th><th className="px-4 py-2.5 text-right">Qty</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {keys.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[#526579]">No lot or serial keys recorded yet.</td></tr> : keys.map((k) => (
              <tr key={k.id}>
                <td className="px-4 py-2.5 font-mono text-[12px] font-medium">{k.code}</td>
                <td className="px-4 py-2.5">{k.item_name}</td>
                <td className="px-4 py-2.5">{k.mode}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(k.total_qty)}</td>
                <td className="px-4 py-2.5"><StatusPill tone={k.blocked ? "danger" : "success"}>{k.blocked ? "Held / Blocked" : "Active"}</StatusPill></td>
                <td className="px-4 py-2.5 text-right">
                  {k.blocked ? (
                    <button type="button" onClick={() => void act(k.id, "release")} className="text-[12px] font-medium text-[#11664D] hover:underline">Release</button>
                  ) : (
                    <button type="button" onClick={() => void act(k.id, "hold")} className="text-[12px] font-medium text-[#A12222] hover:underline">Place on hold</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {recalls.length > 0 && (
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4">
          <h2 className="mb-2 text-[14px] font-medium">Hold & recall history</h2>
          <ul className="divide-y divide-[#E1E7EF] text-[13px]">
            {recalls.map((rc) => (
              <li key={rc.id} className="flex justify-between py-2">
                <span><strong>{rc.code}</strong> ({rc.item_name}) — {rc.action}: {rc.reason}</span>
                <span className="text-[12px] text-[#526579]">{new Date(rc.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
