"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku?: string; name?: string; code?: string; bucket?: string }
interface Transfer { id: string; number: string; state: string; business_date: string; sku: string; item_name: string; shipped_qty: string; received_qty: string; snapshot: { toLocationId?: string } }

export default function TransferPage() {
  const toast = useToast();
  const [items, setItems] = useState<Opt[]>([]);
  const [locations, setLocations] = useState<Opt[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [itemId, setItemId] = useState("");
  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [qty, setQty] = useState("5");

  const load = useCallback(async () => {
    const [tr, br] = await Promise.all([fetch("/api/v1/stock/movements"), fetch("/api/v1/meta/bootstrap")]);
    const tj = (await tr.json()) as { transfers?: Transfer[] };
    const bj = (await br.json()) as { items?: Opt[]; locations?: Opt[] };
    setTransfers(tj.transfers ?? []);
    setItems(bj.items ?? []);
    const s = (bj.locations ?? []).filter((l) => l.bucket === "sellable" || l.bucket === "hold");
    setLocations(s);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
    if (s[0] && !fromLocationId) setFromLocationId(s[0].id);
    if (s[1] && !toLocationId) setToLocationId(s[1].id);
  }, [itemId, fromLocationId, toLocationId]);

  useScheduledLoad(load);

  async function ship(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/stock/movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "transfer_ship", itemId, fromLocationId, toLocationId, qty }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Transfer dispatch failed", j.message); return; }
    toast.success("Transfer dispatched to transit", j.number);
    void load();
  }

  async function receive(t: Transfer) {
    const rem = Number(t.shipped_qty) - Number(t.received_qty);
    const res = await fetch("/api/v1/stock/movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "transfer_receive", transferDocId: t.id, toLocationId: t.snapshot.toLocationId ?? locations[0]?.id, qty: String(rem) }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Receipt failed", j.message); return; }
    toast.success("Transfer received", j.number);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="I05" title="Stock transfer" subtitle="Two-step transit transfers preserve exact company carrying value with partial receipt support." offlineMode="Queue" />
      <form onSubmit={ship} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">
          {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
        </select>
        <select value={fromLocationId} onChange={(e) => setFromLocationId(e.target.value)} className="ds-control text-[14px]">
          {locations.map((l) => <option key={l.id} value={l.id}>From: {l.code}</option>)}
        </select>
        <select value={toLocationId} onChange={(e) => setToLocationId(e.target.value)} className="ds-control text-[14px]">
          {locations.map((l) => <option key={l.id} value={l.id}>To: {l.code}</option>)}
        </select>
        <input required type="number" step="0.000001" min="0.000001" value={qty} onChange={(e) => setQty(e.target.value)} className="ds-control text-[14px] tabular-nums" />
        <button type="submit" disabled={!itemId || fromLocationId === toLocationId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Dispatch transfer</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr><th className="px-5 py-3.5">Transfer</th><th className="px-5 py-3.5">Item</th><th className="px-5 py-3.5 text-right">Shipped</th><th className="px-5 py-3.5 text-right">Received</th><th className="px-5 py-3.5">State</th><th className="px-5 py-3.5"></th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {transfers.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">No transfers dispatched yet.</td></tr> : transfers.map((t) => (
              <tr key={t.id} className="hover:bg-[#F8FAFC] transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px]">{t.number}</td>
                <td className="px-5 py-3.5 font-medium">{t.item_name}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(t.shipped_qty)}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(t.received_qty)}</td>
                <td className="px-5 py-3.5"><StatusPill tone={t.state === "closed" ? "success" : "warning"}>{t.state}</StatusPill></td>
                <td className="px-5 py-3.5 text-right">{t.state !== "closed" && <button type="button" onClick={() => void receive(t)} className="text-[13px] font-bold text-[#0057A8] hover:text-[#005097] hover:underline cursor-pointer">Receive remaining</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
