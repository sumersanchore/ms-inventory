"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Party { id: string; name: string }
interface OpenDoc { doc_id: string; doc_number: string; party_id: string; side: string; balance_due: string }
interface Pay { id: string; number: string; business_date: string; party_name: string; direction: string; mode: string; reference_no: string | null; amount: string; unallocated: string }
interface Alloc { id: string; debit_number: string; credit_number: string; amount: string; is_voided: boolean }

export default function PaymentsPage() {
  const toast = useToast();
  const [parties, setParties] = useState<Party[]>([]);
  const [openDocs, setOpenDocs] = useState<OpenDoc[]>([]);
  const [payments, setPayments] = useState<Pay[]>([]);
  const [allocs, setAllocs] = useState<Alloc[]>([]);
  const [partyId, setPartyId] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [mode, setMode] = useState("bank_transfer");
  const [amount, setAmount] = useState("600");
  const [targetDocId, setTargetDocId] = useState("");
  const [referenceNo, setReferenceNo] = useState("");

  const load = useCallback(async () => {
    const [fr, br] = await Promise.all([fetch("/api/v1/finance"), fetch("/api/v1/meta/bootstrap")]);
    const fj = (await fr.json()) as { payments?: Pay[]; openAmounts?: OpenDoc[]; allocations?: Alloc[] };
    const bj = (await br.json()) as { parties?: Party[] };
    setPayments(fj.payments ?? []);
    setOpenDocs((fj.openAmounts ?? []).filter((o) => (o.side === "AR" || o.side === "AP") && Number(o.balance_due) > 0));
    setAllocs(fj.allocations ?? []);
    setParties(bj.parties ?? []);
    if (bj.parties?.[0] && !partyId) setPartyId(bj.parties[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "payment", partyId, direction, mode, amount, targetDocId: targetDocId || null, referenceNo: referenceNo || undefined }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; allocated?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Payment failed", j.message); return; }
    toast.success("Payment recorded (stock unchanged)", `${j.number} · Allocated ${formatInr(j.allocated)}`);
    setReferenceNo("");
    void load();
  }

  async function reverse(allocationId: string) {
    const res = await fetch("/api/v1/finance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reverse_allocation", allocationId }) });
    if (!res.ok) { toast.error("Reversal failed"); return; }
    toast.success("Allocation reversed via compensating void row");
    void load();
  }

  const partyOpen = openDocs.filter((o) => o.party_id === partyId);

  return (
    <div className="space-y-6">
      <PageHeader screenId="F01" title="Payments & refunds" subtitle="Settle open AR/AP documents or reverse allocations via immutable compensating entries." offlineMode="Evidence" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={partyId} onChange={(e) => { setPartyId(e.target.value); setTargetDocId(""); }} className="ds-control text-[14px]">{parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select value={direction} onChange={(e) => setDirection(e.target.value as "in" | "out")} className="ds-control text-[14px]"><option value="in">Receipt (Customer)</option><option value="out">Payment (Supplier)</option></select>
        <select value={mode} onChange={(e) => setMode(e.target.value)} className="ds-control text-[14px]"><option value="bank_transfer">Bank Transfer</option><option value="upi">UPI</option><option value="cash">Cash</option><option value="cheque">Cheque</option></select>
        <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="ds-control text-[14px]" />
        <select value={targetDocId} onChange={(e) => setTargetDocId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Advance / Unallocated</option>
          {partyOpen.map((o) => <option key={o.doc_id} value={o.doc_id}>{o.doc_number} (Due {formatInr(o.balance_due)})</option>)}
        </select>
        <button type="submit" disabled={!partyId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Record payment</button>
      </form>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="ds-table-wrap">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">Recorded payments</div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3">No</th><th className="px-5 py-3">Party</th><th className="px-5 py-3">Dir</th><th className="px-5 py-3 text-right">Amount</th></tr></thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {payments.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No payments yet.</td></tr> : payments.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3 font-mono text-[12px]">{p.number}</td><td className="px-5 py-3">{p.party_name}</td><td className="px-5 py-3"><StatusPill tone={p.direction === "in" ? "success" : "warning"}>{p.direction}</StatusPill></td><td className="px-5 py-3 text-right tabular-nums font-medium">{formatInr(p.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ds-table-wrap">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">Allocations & reversals</div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3">Document</th><th className="px-5 py-3">Payment</th><th className="px-5 py-3 text-right">Amount</th><th className="px-5 py-3"></th></tr></thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {allocs.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">No allocations yet.</td></tr> : allocs.map((a) => (
                <tr key={a.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3 font-mono text-[12px]">{a.debit_number}</td><td className="px-5 py-3 font-mono text-[12px]">{a.credit_number}</td><td className="px-5 py-3 text-right tabular-nums">{formatInr(a.amount)}</td><td className="px-5 py-3 text-right">{a.is_voided ? <StatusPill tone="danger">Reversed</StatusPill> : <button type="button" onClick={() => void reverse(a.id)} className="text-[13px] font-bold text-[#D32F2F] hover:text-[#B71C1C] hover:underline cursor-pointer">Reverse</button>}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
