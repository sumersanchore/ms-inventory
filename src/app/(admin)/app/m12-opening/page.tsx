"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface OpeningRow { id: string; number: string; business_date: string; total_qty: string; total_value: string }
interface Opt { id: string; name?: string; sku?: string; code?: string; bucket?: string }

export default function OpeningBalancesPage() {
  const toast = useToast();
  const [openings, setOpenings] = useState<OpeningRow[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [locations, setLocations] = useState<Opt[]>([]);
  const [locationId, setLocationId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1480");
  const [unitCost, setUnitCost] = useState("60");
  const [trackingCode, setTrackingCode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [or, br] = await Promise.all([fetch("/api/v1/openings"), fetch("/api/v1/meta/bootstrap")]);
    const oj = (await or.json()) as { openings?: OpeningRow[] };
    const bj = (await br.json()) as { items?: Opt[]; locations?: Opt[] };
    setOpenings(oj.openings ?? []);
    setItems(bj.items ?? []);
    const sellable = (bj.locations ?? []).filter((l) => l.bucket === "sellable");
    setLocations(sellable);
    if (sellable[0] && !locationId) setLocationId(sellable[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [itemId, locationId]);

  useScheduledLoad(load);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const commandId = crypto.randomUUID();
      const res = await fetch("/api/v1/openings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commandId,
          locationId,
          lines: [{ itemId, qty, unitCost, ...(trackingCode ? { trackingCode } : {}) }],
        }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; totalValue?: string; message?: string };
      if (!res.ok || !j.ok) { toast.error("Failed to post opening", j.message); return; }
      toast.success("Opening balance posted", `${j.number} · Value ${formatInr(j.totalValue)}`);
      setTrackingCode("");
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M12" title="Opening balances" subtitle="Post initial stock quantities and moving weighted-average carrying value directly into the ledger." offlineMode="Online" />
      <form onSubmit={post} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="block text-[13px] font-medium">Location *</label>
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name ?? l.code}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Item *</label>
          <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium">Opening qty *</label>
          <input required type="number" step="0.000001" min="0.000001" value={qty} onChange={(e) => setQty(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Unit cost (₹) *</label>
          <input required type="number" step="0.01" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        </div>
        <div>
          <label className="block text-[13px] font-medium">Lot / Serial (if tracked)</label>
          <input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="Optional" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        </div>
        <div className="sm:col-span-2 lg:col-span-5 flex items-center justify-between pt-1">
          <p className="text-[13px] text-[#526579] tabular-nums">
            Preview carrying value: <strong className="text-[#172B40]">{formatInr(Number(qty || 0) * Number(unitCost || 0))}</strong>
          </p>
          <button type="submit" disabled={busy || !itemId || !locationId} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white disabled:opacity-50">
            {busy ? "Posting..." : "Post opening"}
          </button>
        </div>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Opening No</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Qty</th><th className="px-4 py-2.5 text-right">Value</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {openings.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No opening balances posted yet.</td></tr> : openings.map((o) => (
              <tr key={o.id}><td className="px-4 py-2.5 font-mono text-[12px]">{o.number}</td><td className="px-4 py-2.5">{o.business_date}</td><td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(o.total_qty)}</td><td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatInr(o.total_value)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
