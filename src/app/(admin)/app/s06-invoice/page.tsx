"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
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
    <div className="space-y-5">
      <PageHeader screenId="S06" title="Sales invoice & Sell Now" subtitle="Sell Now writes dispatch and tax invoice in one transaction. Invoice-only creates AR with zero stock legs." offlineMode="Online" />
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode("sell_now")} className={`h-9 rounded-[6px] border px-4 text-[13px] font-medium ${mode === "sell_now" ? "border-[#0859B6] bg-[#EBF3FC] text-[#0859B6]" : "border-[#E1E7EF] bg-white"}`}>Sell Now (Atomic Dispatch + Invoice)</button>
        <button type="button" onClick={() => setMode("invoice_only")} className={`h-9 rounded-[6px] border px-4 text-[13px] font-medium ${mode === "invoice_only" ? "border-[#0859B6] bg-[#EBF3FC] text-[#0859B6]" : "border-[#E1E7EF] bg-white"}`}>Invoice Only (No Stock Leg)</button>
      </div>
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <select required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        {mode === "sell_now" ? (
          <>
            <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
            <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
            <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          </>
        ) : (
          <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Taxable amount (₹)" className="sm:col-span-2 h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        )}
        <select value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          {["0", "5", "12", "18", "28"].map((t) => <option key={t} value={t}>GST {t}%</option>)}
        </select>
        <button type="submit" disabled={!partyId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Post invoice</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Invoice</th><th className="px-4 py-2.5">Customer</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Total</th><th className="px-4 py-2.5">Mode</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {docs.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No sales invoices yet.</td></tr> : docs.map((d) => (
              <tr key={d.id}><td className="px-4 py-2.5 font-mono text-[12px] font-medium">{d.number}</td><td className="px-4 py-2.5">{d.party_name}</td><td className="px-4 py-2.5">{d.business_date}</td><td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatInr(d.snapshot?.total)}</td><td className="px-4 py-2.5"><StatusPill tone="success">{d.kind}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
