"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/primitives";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku?: string; name?: string; code?: string; unit_symbol?: string; bucket?: string }

export default function OtherReceiptPage() {
  const toast = useToast();
  const { online } = useOfflineSyncState();
  const [items, setItems] = useState<Opt[]>([]);
  const [locations, setLocations] = useState<Opt[]>([]);
  const [itemId, setItemId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("Non-trade stock receipt");
  const [trackingCode, setTrackingCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/v1/meta/bootstrap").then((r) => r.json()).then((d: { items?: Opt[]; locations?: Opt[] }) => {
      setItems(d.items ?? []);
      const s = (d.locations ?? []).filter((l) => l.bucket === "sellable");
      setLocations(s);
      if (d.items?.[0]) setItemId(d.items[0].id);
      if (s[0]) setLocationId(s[0].id);
    }).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { kind: "other_in", commandId: crypto.randomUUID(), itemId, locationId, qty, unitCost, reason, ...(trackingCode ? { trackingCode } : {}) };
    if (!online) {
      toast.warning("Reconnect to save. Offline storage is unavailable.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/stock/movements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = (await res.json()) as { ok?: boolean; number?: string; onHand?: string; message?: string };
      if (!res.ok || !j.ok) { toast.error("Receipt failed", j.message); return; }
      toast.success("Receipt posted", `${j.number} · On hand ${j.onHand}`);
      setTrackingCode("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader screenId="I03" title="Other stock receipt" subtitle="Record non-purchase receipts (samples, found stock, customer material). Use Receive Goods for supplier deliveries." offlineMode="Queue" />
      <form onSubmit={submit} className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[13px] font-bold text-[#141517]">Item *</label>
            <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="mt-1 ds-control w-full text-[14px]">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#141517]">Destination location *</label>
            <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="mt-1 ds-control w-full text-[14px]">
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name ?? l.code}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#141517]">Quantity *</label>
            <input required type="number" step="0.000001" min="0.000001" value={qty} onChange={(e) => setQty(e.target.value)} className="mt-1 ds-control w-full text-[14px] tabular-nums" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#141517]">Unit cost (₹) *</label>
            <input required type="number" step="0.01" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="mt-1 ds-control w-full text-[14px] tabular-nums" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#141517]">Lot / Serial (if tracked)</label>
            <input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-[5px] border border-[#E2E2DD] px-3.5 font-mono text-[14px] font-medium" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#141517]">Purpose / reason *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 ds-control w-full text-[14px]" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={busy || !itemId} className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">
            {busy ? "Posting..." : online ? "Post receipt" : "Save on device"}
          </button>
        </div>
      </form>
    </div>
  );
}
