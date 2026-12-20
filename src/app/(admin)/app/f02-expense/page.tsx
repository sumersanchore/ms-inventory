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
    <div className="space-y-5">
      <PageHeader screenId="F02" title="Expenses" subtitle="Record freight, electricity, labour, maintenance, and overhead costs." offlineMode="Evidence" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-4">
        <input required value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes / bill ref" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save expense</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Voucher</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Amount</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rows.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No expenses recorded yet.</td></tr> : rows.map((r) => (
              <tr key={r.id}><td className="px-4 py-2.5 font-mono text-[12px]">{r.number}</td><td className="px-4 py-2.5 font-medium">{r.snapshot?.category}</td><td className="px-4 py-2.5">{r.business_date}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatInr(r.snapshot?.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
