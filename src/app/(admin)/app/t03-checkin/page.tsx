"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Asset { key_id: string; tag: string; item_name: string; holder_name: string | null; due_on: string | null; condition: string }

export default function ToolReturnPage() {
  const toast = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/tools");
    const j = (await r.json()) as { assets?: Asset[] };
    setAssets((j.assets ?? []).filter((a) => a.condition === "checked_out"));
  }, []);

  useScheduledLoad(load);

  async function checkin(keyId: string, damaged: boolean) {
    const res = await fetch("/api/v1/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "return", keyId, damaged }) });
    const j = (await res.json()) as { ok?: boolean; condition?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Return failed", j.message); return; }
    toast.success(damaged ? "Tool routed to Maintenance (damaged)" : "Tool returned usable");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="T03" title="Tool return & damage" subtitle="Usable returns go back to storage; damaged tools stay locked until maintenance passes." offlineMode="Mixed" />
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Tag</th><th className="px-5 py-3.5">Tool</th><th className="px-5 py-3.5">Holder</th><th className="px-5 py-3.5">Due</th><th className="px-5 py-3.5 text-right">Check-in</th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {assets.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No tools are currently checked out.</td></tr> : assets.map((a) => (
              <tr key={a.key_id} className="hover:bg-[#FAFAF8] transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px]">{a.tag}</td>
                <td className="px-5 py-3.5 font-medium">{a.item_name}</td>
                <td className="px-5 py-3.5">{a.holder_name}</td>
                <td className="px-5 py-3.5"><StatusPill tone="warning">{a.due_on ?? "—"}</StatusPill></td>
                <td className="px-5 py-3.5 text-right space-x-2">
                  <button type="button" onClick={() => void checkin(a.key_id, false)} className="text-[12px] font-medium text-[#0F4C81] hover:underline">Return usable</button>
                  <button type="button" onClick={() => void checkin(a.key_id, true)} className="text-[13px] font-bold text-[#B42318] hover:text-[#911C13] hover:underline cursor-pointer">Mark damaged</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
