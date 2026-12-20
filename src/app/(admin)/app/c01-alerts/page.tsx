"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Rule { id: string; name: string; kind: string; channel: string; target: string | null; is_automation: boolean; enabled: boolean }

export default function AlertsPage() {
  const toast = useToast();
  const [rules, setRules] = useState<Rule[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("low_stock");
  const [channel, setChannel] = useState("in_app");
  const [target, setTarget] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/settings");
    const j = (await r.json()) as { rules?: Rule[] };
    setRules((j.rules ?? []).filter((x) => !x.is_automation));
  }, []);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "rule", name, kind, channel, target, isAutomation: false }) });
    if (!res.ok) { toast.error("Failed to save alert"); return; }
    toast.success("Notification rule saved");
    setName("");
    setTarget("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="C01" title="Notifications" subtitle="Configure low-stock, overdue PO, tool return, and sync conflict alerts." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alert name" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          <option value="low_stock">Low stock</option><option value="overdue_po">Overdue PO</option><option value="overdue_tool">Overdue tool</option><option value="pending_job_work">Pending job work</option><option value="sync_conflict">Sync conflict</option><option value="expiry_soon">Batch expiry soon</option>
        </select>
        <select value={channel} onChange={(e) => setChannel(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="in_app">In-app</option><option value="email">Email</option><option value="webhook">Webhook</option></select>
        <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target email / URL" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save alert</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Rule</th><th className="px-4 py-2.5">Trigger</th><th className="px-4 py-2.5">Channel</th><th className="px-4 py-2.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rules.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No alert rules configured yet.</td></tr> : rules.map((r) => (
              <tr key={r.id}><td className="px-4 py-2.5 font-medium">{r.name}</td><td className="px-4 py-2.5">{r.kind}</td><td className="px-4 py-2.5">{r.channel}</td><td className="px-4 py-2.5"><StatusPill tone="success">Active</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
