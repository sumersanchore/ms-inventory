"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name: string; customer: boolean }
interface Doc { id: string; kind: string; number: string; business_date: string; party_name: string | null; snapshot: { amount?: string } }

export default function CreditNotesPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([fetch("/api/v1/sales"), fetch("/api/v1/meta/bootstrap")]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "credit_note"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    if (c[0] && !partyId) setPartyId(c[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/sales", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "credit_note", partyId, amount, notes }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Credit note failed", j.message); return; }
    toast.success("Credit note posted", j.number);
    setAmount("");
    setNotes("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="S08" title="Credit notes" subtitle="Issue customer credit balances on the party statement without altering stock." offlineMode="Online" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-4">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="ds-control text-[14px]" />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason / ref" className="ds-control text-[14px]" />
        <button type="submit" disabled={!partyId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Post credit note</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Credit Note</th><th className="px-5 py-3.5">Customer</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Amount</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {docs.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No credit notes posted yet.</td></tr> : docs.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{d.number}</td><td className="px-5 py-3.5">{d.party_name}</td><td className="px-5 py-3.5">{d.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums font-medium">{formatInr(d.snapshot?.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
