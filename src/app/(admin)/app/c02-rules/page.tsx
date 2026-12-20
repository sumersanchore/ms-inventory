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
    <div className="space-y-5">
      <PageHeader screenId="C02" title="Automation rules" subtitle="Automation generates reminders and draft POs only — unattended stock posting is strictly disallowed." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Auto-draft PO on shortage" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="draft_po">Draft PO on reorder</option><option value="low_stock">Low stock reminder</option><option value="overdue_tool">Overdue tool reminder</option></select>
        <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Enable rule</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Automation</th><th className="px-4 py-2.5">Trigger</th><th className="px-4 py-2.5">Safety Mode</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rules.length === 0 ? <tr><td colSpan={3} className="px-4 py-6 text-center text-[#526579]">No automation rules enabled yet.</td></tr> : rules.map((r) => (
              <tr key={r.id}><td className="px-4 py-2.5 font-medium">{r.name}</td><td className="px-4 py-2.5">{r.kind}</td><td className="px-4 py-2.5"><StatusPill tone="success">Draft / Reminder only</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
