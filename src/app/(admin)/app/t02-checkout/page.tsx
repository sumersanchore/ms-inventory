"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Asset { key_id: string; tag: string; item_name: string; condition: string }
interface Emp { id: string; code: string; name: string }
interface Checkout { issue_doc: string; tag: string; employee_name: string; due_on: string; return_doc: string | null }

export default function ToolIssuePage() {
  const toast = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [emps, setEmps] = useState<Emp[]>([]);
  const [checkouts, setCheckouts] = useState<Checkout[]>([]);
  const [keyId, setKeyId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [dueOn, setDueOn] = useState(() => new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10));

  const load = useCallback(async () => {
    const [tr, br] = await Promise.all([fetch("/api/v1/tools"), fetch("/api/v1/meta/bootstrap")]);
    const tj = (await tr.json()) as { assets?: Asset[]; checkouts?: Checkout[] };
    const bj = (await br.json()) as { employees?: Emp[] };
    setAssets(tj.assets ?? []);
    setCheckouts(tj.checkouts ?? []);
    setEmps(bj.employees ?? []);
    if (tj.assets?.[0] && !keyId) setKeyId(tj.assets[0].key_id);
    if (bj.employees?.[0] && !employeeId) setEmployeeId(bj.employees[0].id);
  }, [keyId, employeeId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "issue", keyId, employeeId, dueOn }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Checkout blocked", j.message); return; }
    toast.success("Tool issued", j.number);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="T02" title="Tool issue" subtitle="Unique open-checkout guard blocks duplicate issues or damaged tools." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-4">
        <select required value={keyId} onChange={(e) => setKeyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{assets.map((a) => <option key={a.key_id} value={a.key_id}>{a.tag} · {a.item_name} ({a.condition})</option>)}</select>
        <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{emps.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.code})</option>)}</select>
        <input required type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" disabled={!keyId || !employeeId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Issue tool</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Tag</th><th className="px-4 py-2.5">Employee</th><th className="px-4 py-2.5">Due Date</th><th className="px-4 py-2.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {checkouts.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No checkouts yet.</td></tr> : checkouts.map((c) => (
              <tr key={`${c.issue_doc}-${c.tag}`}><td className="px-4 py-2.5 font-mono text-[12px]">{c.tag}</td><td className="px-4 py-2.5">{c.employee_name}</td><td className="px-4 py-2.5">{c.due_on}</td><td className="px-4 py-2.5"><StatusPill tone={c.return_doc ? "success" : "warning"}>{c.return_doc ? "Returned" : "Checked out"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
