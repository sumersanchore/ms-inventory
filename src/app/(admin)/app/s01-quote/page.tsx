"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; sku?: string; customer?: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; total_qty: string; total_amount: string }

export default function QuotationsPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("10");
  const [rate, setRate] = useState("100");
  const [validUntil, setValidUntil] = useState("");

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([fetch("/api/v1/sales"), fetch("/api/v1/meta/bootstrap")]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; items?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "quote"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "quote_save", partyId, validUntil: validUntil || undefined, lines: [{ itemId, qty, rate, taxRate: 18 }] }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Quote failed", j.message); return; }
    toast.success("Quotation saved", j.number);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="S01" title="Quotations" subtitle="Issue customer quotes with price validity before converting to a Sales Order (S02)." offlineMode="Queue" actions={<Link href="/app/s02-order" className="inline-flex h-9 items-center rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-[13px] font-bold text-[#0F172A]">Sales orders →</Link>} />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="ds-control text-[14px]" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="ds-control text-[14px]" />
        <button type="submit" disabled={!partyId || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Send quote</button>
        <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="ds-control text-[14px]" />
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Quote</th><th className="px-5 py-3.5">Customer</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Qty</th><th className="px-5 py-3.5 text-right">Total</th><th className="px-5 py-3.5">State</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {docs.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No quotations yet.</td></tr> : docs.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{d.number}</td><td className="px-5 py-3.5">{d.party_name}</td><td className="px-5 py-3.5">{d.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(d.total_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(d.total_amount)}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{d.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
