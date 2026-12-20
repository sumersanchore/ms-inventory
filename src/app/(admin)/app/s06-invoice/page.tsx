"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, SegmentedFilter, StatusPill, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; customer?: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; snapshot: { total?: string } }

export default function InvoiceSellNowPage() {
  const toast = useToast();
  const [mode, setMode] = useState<"sell_now" | "invoice_only">("sell_now");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("100");
  const [taxRate, setTaxRate] = useState("18");
  const [amount, setAmount] = useState("1000");

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([fetch("/api/v1/sales"), fetch("/api/v1/meta/bootstrap")]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "invoice" || d.kind === "sell_now"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body =
      mode === "sell_now"
        ? { action: "sell_now", partyId, warehouseId, itemId, qty, rate, taxRate: Number(taxRate) }
        : { action: "invoice_only", partyId, amount, taxAmount: String((Number(amount) * Number(taxRate)) / 100) };
    const res = await fetch("/api/v1/sales", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await res.json()) as { ok?: boolean; number?: string; total?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Invoice failed", j.message); return; }
    toast.success(mode === "sell_now" ? "Dispatch & Invoice posted atomically" : "Invoice posted (no stock change)", `${j.number} · ${formatInr(j.total)}`);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="S06" title="Sales invoice & Sell Now" subtitle="Sell Now writes dispatch and tax invoice in one transaction. Invoice-only creates AR with zero stock legs." offlineMode="Online" />
      <SegmentedFilter
        ariaLabel="Invoice mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: "sell_now", label: "Sell Now (Atomic Dispatch + Invoice)" },
          { value: "invoice_only", label: "Invoice Only (No Stock Leg)" },
        ]}
      />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control text-[14px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        {mode === "sell_now" ? (
          <>
            <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
            <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="ds-control text-[14px]" />
            <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="ds-control text-[14px]" />
          </>
        ) : (
          <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Taxable amount (₹)" className="sm:col-span-2 ds-control text-[14px]" />
        )}
        <select value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="ds-control text-[14px]">
          {["0", "5", "12", "18", "28"].map((t) => <option key={t} value={t}>GST {t}%</option>)}
        </select>
        <button type="submit" disabled={!partyId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Post invoice</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Invoice</th><th className="px-5 py-3.5">Customer</th><th className="px-5 py-3.5">Date</th><th className="px-5 py-3.5 text-right">Total</th><th className="px-5 py-3.5">Mode</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {docs.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">No sales invoices yet.</td></tr> : docs.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px] font-medium">{d.number}</td><td className="px-5 py-3.5">{d.party_name}</td><td className="px-5 py-3.5">{d.business_date}</td><td className="px-5 py-3.5 text-right tabular-nums font-medium">{formatInr(d.snapshot?.total)}</td><td className="px-5 py-3.5"><StatusPill tone="success">{d.kind}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
