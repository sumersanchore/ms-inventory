"use client";

import React, { useEffect, useState } from "react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku?: string; name?: string; code?: string; bucket?: string }

export default function StockAdjustmentPage() {
  const toast = useToast();
  const { online } = useOfflineSyncState();
  const [items, setItems] = useState<Opt[]>([]);
  const [locations, setLocations] = useState<Opt[]>([]);
  const [itemId, setItemId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [countedQty, setCountedQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/v1/meta/bootstrap").then((r) => r.json()).then((d: { items?: Opt[]; locations?: Opt[] }) => {
      setItems(d.items ?? []);
      const s = (d.locations ?? []).filter((l) => l.bucket === "sellable" || l.bucket === "hold");
      setLocations(s);
      if (d.items?.[0]) setItemId(d.items[0].id);
      if (s[0]) setLocationId(s[0].id);
    }).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!online) {
      toast.warning("Reconnect to save your draft and review the adjustment.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "adjust", itemId, locationId, countedQty, ...(unitCost ? { unitCost } : {}), reason }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; delta?: string; message?: string };
      if (!res.ok || !j.ok) { toast.error("Adjustment rejected", j.message); return; }
      toast.success("Adjustment posted", `${j.number} · Delta ${j.delta}`);
      setCountedQty("");
      setReason("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader screenId="I06" title="Stock adjustment" subtitle="Evidence-gated variance reconciliation. Online confirmation is required before posting to the ledger." offlineMode="Evidence" />
      <form onSubmit={submit} className="space-y-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex justify-between items-center">
          <span className="text-[13px] text-[#64748B]">Compare physical count against live reserved stock.</span>
          <StatusPill tone={online ? "success" : "warning"}>{online ? "Ready to post" : "Evidence draft"}</StatusPill>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[13px] font-bold text-[#0F172A]">Item *</label>
            <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="mt-1 ds-control w-full text-[14px]">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#0F172A]">Location *</label>
            <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="mt-1 ds-control w-full text-[14px]">
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name ?? l.code}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#0F172A]">Actual counted qty *</label>
            <input required type="number" step="0.000001" min="0" value={countedQty} onChange={(e) => setCountedQty(e.target.value)} className="mt-1 ds-control w-full text-[14px] tabular-nums" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#0F172A]">Unit cost if surplus (₹)</label>
            <input type="number" step="0.01" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Defaults to weighted avg" className="mt-1 ds-control w-full text-[14px] tabular-nums" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[13px] font-bold text-[#0F172A]">Mandatory adjustment reason *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Breakage, cycle count variance, evaporation loss..." className="mt-1 ds-control w-full text-[14px]" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[13px] font-bold text-[#0F172A]">Supervisor evidence note</label>
            <textarea rows={2} value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} className="mt-1 w-full rounded-[12px] border border-[#E2E8F0] p-2.5 text-[13px]" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={busy || !itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">
            {busy ? "Posting..." : online ? "Post adjustment" : "Save evidence"}
          </button>
        </div>
      </form>
    </div>
  );
}
