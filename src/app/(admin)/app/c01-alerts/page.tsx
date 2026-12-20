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
    <div className="space-y-6">
      <PageHeader screenId="C01" title="Notifications" subtitle="Configure low-stock, overdue PO, tool return, and sync conflict alerts." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alert name" className="ds-control text-[14px]" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="ds-control text-[14px]">
          <option value="low_stock">Low stock</option><option value="overdue_po">Overdue PO</option><option value="overdue_tool">Overdue tool</option><option value="pending_job_work">Pending job work</option><option value="sync_conflict">Sync conflict</option><option value="expiry_soon">Batch expiry soon</option>
        </select>
        <select value={channel} onChange={(e) => setChannel(e.target.value)} className="ds-control text-[14px]"><option value="in_app">In-app</option><option value="email">Email</option><option value="webhook">Webhook</option></select>
        <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target email / URL" className="ds-control text-[14px]" />
        <button type="submit" className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Save alert</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Rule</th><th className="px-5 py-3.5">Trigger</th><th className="px-5 py-3.5">Channel</th><th className="px-5 py-3.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rules.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No alert rules configured yet.</td></tr> : rules.map((r) => (
              <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-medium">{r.name}</td><td className="px-5 py-3.5">{r.kind}</td><td className="px-5 py-3.5">{r.channel}</td><td className="px-5 py-3.5"><StatusPill tone="success">Active</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
