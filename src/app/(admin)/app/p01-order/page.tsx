"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; sku?: string; supplier?: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; total_qty: string; total_amount: string }

export default function PurchaseOrdersPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("100");
  const [rate, setRate] = useState("10");
  const [taxRate, setTaxRate] = useState("18");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/purchases"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; items?: Opt[] };
    setDocs((pj.documents ?? []).filter((d) => d.kind === "purchase_order"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    setItems(bj.items ?? []);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "po_create", partyId, lines: [{ itemId, qty, rate, taxRate: Number(taxRate) }] }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("PO failed", j.message); return; }
    toast.success("Purchase order confirmed", j.number);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="P01" title="Purchase orders" subtitle="Confirm supplier purchase commitments before receiving goods via GRN (P02)." offlineMode="Queue" actions={<Link href="/app/p02-receive" className="inline-flex h-9 items-center rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-[13px] font-bold text-[#0F172A]">Receive GRN →</Link>} />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Supplier...</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Item...</option>
          {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
        </select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="ds-control text-[14px] tabular-nums" />
        <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="ds-control text-[14px] tabular-nums" />
        <select value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="ds-control text-[14px]">
          {["0", "5", "12", "18", "28"].map((t) => <option key={t} value={t}>GST {t}%</option>)}
        </select>
        <button type="submit" disabled={!partyId || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Confirm order</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr><th className="px-5 py-3.5">PO Number</th><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Qty</th><th className="px-5 py-3.5 text-right">Total</th><th className="px-5 py-3.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {docs.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No purchase orders yet.</td></tr> : docs.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px] font-medium">{d.number}</td><td className="px-5 py-3.5">{d.party_name}</td><td className="px-5 py-3.5">{d.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(d.total_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(d.total_amount)}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{d.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
