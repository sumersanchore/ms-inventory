"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Expense { id: string; number: string; business_date: string; party_name: string | null; snapshot: { category?: string; amount?: string; notes?: string } }

export default function ExpensesPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Expense[]>([]);
  const [category, setCategory] = useState("Freight & Transport");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/finance");
    const j = (await r.json()) as { expenses?: Expense[] };
    setRows(j.expenses ?? []);
  }, []);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/finance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "expense", category, amount, notes }) });
    const j = (await res.json()) as { ok?: boolean; number?: string };
    if (!res.ok || !j.ok) { toast.error("Failed to save expense"); return; }
    toast.success("Expense saved", j.number);
    setAmount("");
    setNotes("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="F02" title="Expenses" subtitle="Record freight, electricity, labour, maintenance, and overhead costs." offlineMode="Evidence" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-4">
        <input required value={category} onChange={(e) => setCategory(e.target.value)} className="ds-control text-[14px]" />
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="ds-control text-[14px]" />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes / bill ref" className="ds-control text-[14px]" />
        <button type="submit" className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Save expense</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Voucher</th><th className="px-5 py-3.5">Category</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Amount</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No expenses recorded yet.</td></tr> : rows.map((r) => (
              <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{r.number}</td><td className="px-5 py-3.5 font-medium">{r.snapshot?.category}</td><td className="px-5 py-3.5">{r.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(r.snapshot?.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
