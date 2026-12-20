"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, WifiOff, CheckCircle2 } from "lucide-react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";
import { enqueueOfflineCommand, getActiveVault } from "@/offline";

interface BootstrapItem {
  id: string;
  sku: string;
  name: string;
  unit_symbol: string;
  tracking: string;
}

interface BootstrapLoc {
  id: string;
  code: string;
  name: string;
  bucket: string;
}

export default function QuickEntryPage() {
  const toast = useToast();
  const { online } = useOfflineSyncState();
  const pending = useRef<{ id: string; body: string } | null>(null);
  const [purpose, setPurpose] = useState<"other_in" | "consume" | "supplier" | "sell">("other_in");
  const [items, setItems] = useState<BootstrapItem[]>([]);
  const [locations, setLocations] = useState<BootstrapLoc[]>([]);
  const [itemId, setItemId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ status: string; number?: string; message?: string } | null>(null);

  useEffect(() => {
    fetch("/api/v1/meta/bootstrap")
      .then((r) => r.json())
      .then((d: { items?: BootstrapItem[]; locations?: BootstrapLoc[] }) => {
        setItems(d.items ?? []);
        const sellable = (d.locations ?? []).filter((l) => l.bucket === "sellable");
        setLocations(sellable);
        if (sellable[0]) setLocationId(sellable[0].id);
        if (d.items?.[0]) setItemId(d.items[0].id);
      })
      .catch(() => toast.error("Reconnect to load item and location choices."));
  }, [toast]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    if (purpose === "supplier" || purpose === "sell") return;
    if (!itemId || !locationId || Number(qty) <= 0) {
      toast.error("Fill item, location, and positive quantity.");
      return;
    }

    if (!online) {
      const vault = await getActiveVault().catch(() => null);
      if (!vault) {
        toast.warning("Device not enrolled for offline entry", "Open Sync Centre while online to enable offline entry.");
        return;
      }
      const cmdId = crypto.randomUUID();
      setBusy(true);
      try {
        await enqueueOfflineCommand({
          id: cmdId,
          type: "quick.v1",
          dependsOn: [],
          capturedAt: new Date().toISOString(),
          data: {
            action: purpose,
            itemId,
            locationId,
            qty,
            reason: reason.trim() || (purpose === "other_in" ? "Quick receipt" : "Quick internal issue"),
            ...(purpose === "other_in" ? { unitCost } : {}),
          },
        });
        const tempRef = `TEMP-${cmdId.slice(0, 6).toUpperCase()}`;
        setResult({ status: "queued", number: tempRef, message: "Saved in encrypted IndexedDB outbox; syncs automatically when connected." });
        toast.success("Saved on device", tempRef);
        setQty("");
        setReason("");
      } catch (err) {
        toast.error("Failed to save on device", err instanceof Error ? err.message : undefined);
      } finally {
        setBusy(false);
      }
      return;
    }

    const payload = {
      action: purpose,
      itemId,
      locationId,
      qty,
      reason: reason.trim() || (purpose === "other_in" ? "Quick receipt" : "Quick internal issue"),
      ...(purpose === "other_in" ? { unitCost } : {}),
    };
    const body = JSON.stringify(payload);
    if (pending.current && pending.current.body !== body) {
      toast.warning("Retry the original entry before editing it because the previous response was lost.");
      return;
    }
    const commandId = pending.current?.id ?? crypto.randomUUID();
    pending.current = { id: commandId, body };
    setBusy(true);
    try {
      const res = await fetch("/api/v1/stock/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: commandId, data: payload }),
      });
      const data = (await res.json()) as { status?: string; number?: string; message?: string; code?: string };
      if (res.status >= 500) throw new Error("Posting outcome unavailable");
      pending.current = null;
      if (res.ok && data.status === "applied") {
        setResult({ status: "applied", ...(data.number ? { number: data.number } : {}) });
        toast.success("Confirmed in PostgreSQL", data.number ?? "Posted");
        setQty("");
        setReason("");
      } else {
        toast.error(data.code ?? "Posting rejected", data.message);
      }
    } catch {
      toast.warning("Posting response unavailable", "Retry the same entry to reconcile the original command.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        screenId="A06"
        title="Quick entry"
        subtitle="Route by business purpose. Supplier receipts and official sales invoices use dedicated chains."
        offlineMode="Queue"
      />

      {!online && (
        <div className="flex items-center gap-2 rounded-[6px] border border-[#A15C05]/30 bg-[#FFF5E5] px-4 py-2.5 text-[13px] text-[#A15C05]">
          <WifiOff className="h-4 w-4" />
          Reconnect to post receipts or issues.
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { key: "other_in", title: "Other Receipt", desc: "Non-trade in (I03)" },
          { key: "consume", title: "Internal Issue", desc: "Consume stock (I04)" },
          { key: "supplier", title: "Supplier GRN", desc: "Purchase path (P02)" },
          { key: "sell", title: "Sell Now", desc: "Sales invoice (S06)" },
        ].map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPurpose(p.key as typeof purpose)}
            className={`rounded-[6px] border p-3 text-left transition-colors ${
              purpose === p.key
                ? "border-[#0859B6] bg-[#EBF3FC]"
                : "border-[#E1E7EF] bg-white hover:border-[#0859B6]/50"
            }`}
          >
            <p className="text-[13px] font-semibold text-[#172B40]">{p.title}</p>
            <p className="mt-0.5 text-[11px] text-[#526579]">{p.desc}</p>
          </button>
        ))}
      </div>

      {purpose === "supplier" ? (
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5">
          <h2 className="text-[15px] font-medium text-[#172B40]">Supplier deliveries use GRN (P02)</h2>
          <p className="mt-1 text-[13px] text-[#526579]">
            Keep supplier challans, inspection hold splits, and payable bills linked properly without double-counting stock.
          </p>
          <Link href="/app/p02-receive" className="mt-4 inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">
            Open Goods Receipt (P02) <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : purpose === "sell" ? (
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5">
          <h2 className="text-[15px] font-medium text-[#172B40]">Direct sales use Sell Now / Invoice (S06)</h2>
          <p className="mt-1 text-[13px] text-[#526579]">
            Online Sell Now writes dispatch and tax invoice atomically in one transaction. When offline, queue a Dispatch (S05) draft first.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/app/s06-invoice" className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">
              Open Sell Now / Invoice (S06)
            </Link>
            <Link href="/app/s05-dispatch" className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-[#E1E7EF] bg-white px-4 text-[13px] font-medium text-[#172B40]">
              Offline Dispatch (S05)
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-medium text-[#172B40]">
              {purpose === "other_in" ? "Quick Non-Trade Receipt" : "Quick Internal Issue"}
            </h2>
            <StatusPill tone={online ? "success" : "warning"}>
              {online ? "Posts live" : "Saves on device"}
            </StatusPill>
          </div>

          {items.length === 0 ? (
            <p className="rounded-[6px] bg-[#F5F7FA] p-3 text-[13px] text-[#526579]">
              No items exist yet. <Link href="/app/m01-item" className="font-medium text-[#0859B6] underline">Create your first item (M01)</Link> first.
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-medium">Item *</label>
              <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                <option value="">Select item...</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.sku}) [{it.unit_symbol}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium">Sellable location *</label>
              <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                <option value="">Select location...</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name ?? l.code} ({l.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium">Quantity *</label>
              <input required type="number" step="0.000001" min="0.000001" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="10" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px] tabular-nums" />
            </div>
            {purpose === "other_in" && (
              <div>
                <label className="block text-[13px] font-medium">Unit cost (INR) *</label>
                <input required type="number" step="0.01" min="0" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="60.00" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px] tabular-nums" />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-medium">Reason / reference *</label>
              <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder={purpose === "other_in" ? "Found stock / sample receipt" : "Workshop floor usage"} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={busy || !itemId}
              className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[14px] font-medium text-white hover:bg-[#064B9A] disabled:opacity-50"
            >
              {busy ? "Posting..." : online ? "Review & post" : "Save on device"}
            </button>
          </div>
        </form>
      )}

      {result && (
        <div
          className={`flex items-start gap-2.5 rounded-[6px] border p-4 text-[13px] ${
            result.status === "applied"
              ? "border-[#11664D]/25 bg-[#E8F5F0] text-[#11664D]"
              : result.status === "queued"
                ? "border-[#A15C05]/25 bg-[#FFF5E5] text-[#A15C05]"
                : "border-[#A12222]/25 bg-[#FDECEC] text-[#A12222]"
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">
              {result.status === "applied"
                ? `Confirmed: ${result.number}`
                : result.status === "queued"
                  ? `Saved on device: ${result.number}`
                  : `Rejected / Conflict`}
            </p>
            {result.message ? <p className="mt-0.5 text-[#172B40]">{result.message}</p> : null}
          </div>
        </div>
      )}
    </div>
  );
}
