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
  const [dueOn, setDueOn] = useState("");

  const load = useCallback(async () => {
    const [tr, br] = await Promise.all([fetch("/api/v1/tools"), fetch("/api/v1/meta/bootstrap")]);
    const tj = (await tr.json()) as { assets?: Asset[]; checkouts?: Checkout[] };
    const bj = (await br.json()) as { employees?: Emp[] };
    setAssets(tj.assets ?? []);
    setCheckouts(tj.checkouts ?? []);
    setEmps(bj.employees ?? []);
    setDueOn((prev) => prev || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10));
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
    <div className="space-y-6">
      <PageHeader screenId="T02" title="Tool issue" subtitle="Unique open-checkout guard blocks duplicate issues or damaged tools." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-4">
        <select required value={keyId} onChange={(e) => setKeyId(e.target.value)} className="ds-control text-[14px]">{assets.map((a) => <option key={a.key_id} value={a.key_id}>{a.tag} · {a.item_name} ({a.condition})</option>)}</select>
        <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="ds-control text-[14px]">{emps.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.code})</option>)}</select>
        <input required type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="ds-control text-[14px]" />
        <button type="submit" disabled={!keyId || !employeeId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Issue tool</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Tag</th><th className="px-5 py-3.5">Employee</th><th className="px-5 py-3.5">Due Date</th><th className="px-5 py-3.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {checkouts.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No checkouts yet.</td></tr> : checkouts.map((c) => (
              <tr key={`${c.issue_doc}-${c.tag}`}><td className="px-5 py-3.5 font-mono text-[12px]">{c.tag}</td><td className="px-5 py-3.5">{c.employee_name}</td><td className="px-5 py-3.5">{c.due_on}</td><td className="px-5 py-3.5"><StatusPill tone={c.return_doc ? "success" : "warning"}>{c.return_doc ? "Returned" : "Checked out"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
