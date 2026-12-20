"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface PL { id: string; name: string; side: string; party_name: string | null; valid_from: string; state: string }
interface Tier { id: string; list_name: string; sku: string; item_name: string; unit_symbol: string; min_qty: string; rate: string; discount_pct: string }
interface Opt { id: string; name?: string; symbol?: string; base_unit_id?: string }

export default function PriceListsPage() {
  const toast = useToast();
  const [lists, setLists] = useState<PL[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [name, setName] = useState("");
  const [side, setSide] = useState<"sales" | "purchase">("sales");
  const [priceListId, setPriceListId] = useState("");
  const [itemId, setItemId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [minQty, setMinQty] = useState("1");
  const [rate, setRate] = useState("");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/masters/price-lists"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { priceLists?: PL[]; tiers?: Tier[] };
    const bj = (await br.json()) as { items?: Opt[]; units?: Opt[] };
    setLists(pj.priceLists ?? []);
    setTiers(pj.tiers ?? []);
    setItems(bj.items ?? []);
    if (pj.priceLists?.[0] && !priceListId) setPriceListId(pj.priceLists[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
    if (bj.units?.[0] && !unitId) setUnitId(bj.units[0].id);
  }, [priceListId, itemId, unitId]);

  useScheduledLoad(load);

  async function saveList(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/price-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list", name, side, validFrom: new Date().toISOString().slice(0, 10), state: "published" }),
    });
    if (!res.ok) { toast.error("Failed to publish list"); return; }
    toast.success("Price list published");
    setName("");
    void load();
  }

  async function saveTier(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/price-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tier", priceListId, itemId, unitId, minQty, rate, discountPct: 0 }),
    });
    if (!res.ok) { toast.error("Failed to add tier"); return; }
    toast.success("Quantity tier saved");
    setRate("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M09" title="Price lists" subtitle="Define customer or supplier pricing lists with volume quantity tiers." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={saveList} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3">
          <h2 className="text-[15px] font-medium">Create & publish list</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Dealer Wholesale Q1" className="sm:col-span-2 h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
            <select value={side} onChange={(e) => setSide(e.target.value as "sales" | "purchase")} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              <option value="sales">Sales</option>
              <option value="purchase">Purchase</option>
            </select>
          </div>
          <button type="submit" className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Publish list</button>
          <ul className="divide-y divide-[#E1E7EF] text-[13px]">
            {lists.map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{l.name}</span>
                <StatusPill tone="primary">{l.side} · {l.state}</StatusPill>
              </li>
            ))}
          </ul>
        </form>

        <form onSubmit={saveTier} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3">
          <h2 className="text-[15px] font-medium">Add volume tier</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={priceListId} onChange={(e) => setPriceListId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <input required type="number" step="0.01" min="0.01" value={minQty} onChange={(e) => setMinQty(e.target.value)} placeholder="Min qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
            <input required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          </div>
          <button type="submit" disabled={!priceListId || !itemId} className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Add tier</button>
        </form>
      </div>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">List</th><th className="px-4 py-2.5">Item</th><th className="px-4 py-2.5 text-right">Min Qty</th><th className="px-4 py-2.5 text-right">Rate</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {tiers.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No pricing tiers added yet.</td></tr> : tiers.map((t) => (
              <tr key={t.id}><td className="px-4 py-2.5">{t.list_name}</td><td className="px-4 py-2.5 font-medium">{t.item_name}</td><td className="px-4 py-2.5 text-right tabular-nums">{t.min_qty} {t.unit_symbol}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatInr(t.rate)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
