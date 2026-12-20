"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name: string; supplier: boolean }
interface Doc { id: string; kind: string; number: string; business_date: string; party_name: string | null; snapshot: { amount?: string; notes?: string } }

export default function VendorCreditsPage() {
  const toast = useToast();
  const [credits, setCredits] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/purchases"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[] };
    setCredits((pj.documents ?? []).filter((d) => d.kind === "vendor_credit"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "credit_post", partyId, amount, notes }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Vendor credit failed", j.message); return; }
    toast.success("Vendor credit posted", j.number);
    setAmount("");
    setNotes("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="P06" title="Vendor credits" subtitle="Record supplier credit notes against open payables without touching stock." offlineMode="Online" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-4">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Credit amount (₹)" className="ds-control text-[14px] tabular-nums" />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason / ref" className="ds-control text-[14px]" />
        <button type="submit" disabled={!partyId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Post vendor credit</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Credit No</th><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Amount</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {credits.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No vendor credits posted yet.</td></tr> : credits.map((c) => (
              <tr key={c.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{c.number}</td><td className="px-5 py-3.5">{c.party_name}</td><td className="px-5 py-3.5">{c.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums font-medium">{formatInr(c.snapshot?.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
