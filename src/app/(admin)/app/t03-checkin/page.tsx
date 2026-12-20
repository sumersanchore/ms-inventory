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
    <div className="space-y-5">
      <PageHeader screenId="T03" title="Tool return & damage" subtitle="Usable returns go back to crib; damaged tools lock out until maintenance passes (T04)." offlineMode="Mixed" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Tag</th><th className="px-4 py-2.5">Tool</th><th className="px-4 py-2.5">Holder</th><th className="px-4 py-2.5">Due</th><th className="px-4 py-2.5 text-right">Check-in</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {assets.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No tools are currently checked out.</td></tr> : assets.map((a) => (
              <tr key={a.key_id}>
                <td className="px-4 py-2.5 font-mono text-[12px]">{a.tag}</td>
                <td className="px-4 py-2.5 font-medium">{a.item_name}</td>
                <td className="px-4 py-2.5">{a.holder_name}</td>
                <td className="px-4 py-2.5"><StatusPill tone="warning">{a.due_on ?? "—"}</StatusPill></td>
                <td className="px-4 py-2.5 text-right space-x-2">
                  <button type="button" onClick={() => void checkin(a.key_id, false)} className="text-[12px] font-medium text-[#11664D] hover:underline">Return usable</button>
                  <button type="button" onClick={() => void checkin(a.key_id, true)} className="text-[12px] font-medium text-[#A12222] hover:underline">Mark damaged</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
