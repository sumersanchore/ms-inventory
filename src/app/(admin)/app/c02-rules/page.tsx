"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Rule { id: string; name: string; kind: string; is_automation: boolean }

export default function AutomationPage() {
  const toast = useToast();
  const [rules, setRules] = useState<Rule[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("draft_po");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/settings");
    const j = (await r.json()) as { rules?: Rule[] };
    setRules((j.rules ?? []).filter((x) => x.is_automation));
  }, []);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "rule", name, kind, channel: "in_app", isAutomation: true }) });
    if (!res.ok) { toast.error("Failed to enable rule"); return; }
    toast.success("Safe automation rule saved", "Creates drafts/reminders only — never auto-posts stock.");
    setName("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="C02" title="Automation rules" subtitle="Automation generates reminders and draft POs only — unattended stock posting is strictly disallowed." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Auto-draft PO on shortage" className="ds-control text-[14px]" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="ds-control text-[14px]"><option value="draft_po">Draft PO on reorder</option><option value="low_stock">Low stock reminder</option><option value="overdue_tool">Overdue tool reminder</option></select>
        <button type="submit" className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Enable rule</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Automation</th><th className="px-5 py-3.5">Trigger</th><th className="px-5 py-3.5">Safety Mode</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rules.length === 0 ? <tr><td colSpan={3} className="px-5 py-10 text-center font-medium text-[#64748B]">No automation rules enabled yet.</td></tr> : rules.map((r) => (
              <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-medium">{r.name}</td><td className="px-5 py-3.5">{r.kind}</td><td className="px-5 py-3.5"><StatusPill tone="success">Draft / Reminder only</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
