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
    <div className="space-y-5">
      <PageHeader screenId="P04" title="Purchase bills" subtitle="Creates an AP payable on the party statement without adding physical stock again." offlineMode="Online" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={grnDocId} onChange={(e) => setGrnDocId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          <option value="">Link GRN (optional)</option>
          {grns.map((g) => <option key={g.id} value={g.id}>{g.number}</option>)}
        </select>
        <input required value={externalRef} onChange={(e) => setExternalRef(e.target.value)} placeholder="Supplier bill no." className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Taxable (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        <input type="number" step="0.01" min="0" value={taxAmount} onChange={(e) => setTaxAmount(e.target.value)} placeholder="Tax (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        <button type="submit" disabled={!partyId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Post bill</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Bill No</th><th className="px-4 py-2.5">Supplier</th><th className="px-4 py-2.5">Supplier Inv</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Total</th><th className="px-4 py-2.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {bills.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[#526579]">No purchase bills posted yet.</td></tr> : bills.map((b) => (
              <tr key={b.id}><td className="px-4 py-2.5 font-mono text-[12px] font-medium">{b.number}</td><td className="px-4 py-2.5">{b.party_name}</td><td className="px-4 py-2.5">{b.external_ref}</td><td className="px-4 py-2.5">{b.business_date}</td><td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatInr(b.snapshot?.total)}</td><td className="px-4 py-2.5"><StatusPill tone="success">{b.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
