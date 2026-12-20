"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name: string; supplier: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; external_ref: string | null; snapshot: { total?: string } }

export default function PurchaseBillPage() {
  const toast = useToast();
  const [bills, setBills] = useState<Doc[]>([]);
  const [grns, setGrns] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [grnDocId, setGrnDocId] = useState("");
  const [externalRef, setExternalRef] = useState("");
  const [amount, setAmount] = useState("1000");
  const [taxAmount, setTaxAmount] = useState("0");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/purchases"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[] };
    setBills((pj.documents ?? []).filter((d) => d.kind === "purchase_bill"));
    setGrns((pj.documents ?? []).filter((d) => d.kind === "grn"));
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
      body: JSON.stringify({ action: "bill_post", partyId, grnDocId: grnDocId || null, externalRef, amount, taxAmount }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Bill failed", j.message); return; }
    toast.success("Purchase bill posted (payable only)", j.number);
    setExternalRef("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="P04" title="Purchase bills" subtitle="Creates an AP payable on the party statement without adding physical stock again." offlineMode="Online" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={grnDocId} onChange={(e) => setGrnDocId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Link GRN (optional)</option>
          {grns.map((g) => <option key={g.id} value={g.id}>{g.number}</option>)}
        </select>
        <input required value={externalRef} onChange={(e) => setExternalRef(e.target.value)} placeholder="Supplier bill no." className="ds-control text-[14px]" />
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Taxable (₹)" className="ds-control text-[14px] tabular-nums" />
        <input type="number" step="0.01" min="0" value={taxAmount} onChange={(e) => setTaxAmount(e.target.value)} placeholder="Tax (₹)" className="ds-control text-[14px] tabular-nums" />
        <button type="submit" disabled={!partyId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Post bill</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr><th className="px-5 py-3.5">Bill No</th><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5">Supplier Inv</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Total</th><th className="px-5 py-3.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {bills.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No purchase bills posted yet.</td></tr> : bills.map((b) => (
              <tr key={b.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px] font-medium">{b.number}</td><td className="px-5 py-3.5">{b.party_name}</td><td className="px-5 py-3.5">{b.external_ref}</td><td className="px-5 py-3.5">{b.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums font-medium">{formatInr(b.snapshot?.total)}</td><td className="px-5 py-3.5"><StatusPill tone="success">{b.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
