"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, WifiOff, CheckCircle2 } from "lucide-react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";
import { enqueueOfflineCommand, getActiveVault } from "@/offline";
import { quickStockRequestSchema } from "@/validations/quick";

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
    let active = true;
    fetch("/api/v1/meta/bootstrap")
      .then((r) => r.json())
      .then((d: { items?: BootstrapItem[]; locations?: BootstrapLoc[] }) => {
        if (!active) return;
        setItems(d.items ?? []);
        const sellable = (d.locations ?? []).filter((l) => l.bucket === "sellable");
        setLocations(sellable);
        if (sellable[0]) setLocationId((prev) => prev || sellable[0]!.id);
        if (d.items?.[0]) setItemId((prev) => prev || d.items![0]!.id);
      })
      .catch(() => {
        if (active) toast.error("Reconnect to load item and location choices.");
      });
    return () => {
      active = false;
    };
  }, [toast]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setResult(null);
    if (purpose === "supplier" || purpose === "sell") return;
    if (!itemId || !locationId || Number(qty) <= 0) {
      toast.error("Fill item, location, and positive quantity.");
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
    const commandId = pending.current?.id ?? crypto.randomUUID();
    const parsed = quickStockRequestSchema.safeParse({ id: commandId, data: payload });
    if (!parsed.success) {
      toast.error("Review the entry", parsed.error.issues[0]?.message);
      return;
    }

    if (!online) {
      if (pending.current) {
        toast.warning("Reconnect to check the original posting", "Its confirmation is still pending.");
        return;
      }
      setBusy(true);
      try {
        const vault = await getActiveVault();
        if (!vault) {
          toast.warning("Device not enrolled for offline entry", "Open Sync Centre while online to enable offline entry.");
          return;
        }
        await enqueueOfflineCommand({
          id: commandId,
          type: "quick.v1",
          dependsOn: [],
          capturedAt: new Date().toISOString(),
          data: parsed.data.data,
        });
        const tempRef = `TEMP-${commandId.slice(0, 6).toUpperCase()}`;
        setResult({
          status: "queued",
          number: tempRef,
          message: "Saved in encrypted IndexedDB outbox; syncs automatically when connected.",
        });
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

    const body = JSON.stringify(parsed.data.data);
    if (pending.current && pending.current.body !== body) {
      toast.warning("Retry the original entry before editing it because the previous response was lost.");
      return;
    }
    pending.current = { id: commandId, body };
    setBusy(true);
    try {
      const res = await fetch("/api/v1/stock/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as {
        status?: string;
        number?: string;
        message?: string;
        code?: string;
      };
      if ([401, 403, 408, 429].includes(res.status) || res.status >= 500) {
        throw new Error("Posting outcome unavailable");
      }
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
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        screenId="A06"
        title="Quick entry"
        subtitle="Route by business purpose. Supplier receipts and official sales invoices use dedicated chains."
        offlineMode="Queue"
      />

      {!online && (
        <div className="flex items-center gap-2.5 rounded-[6px] border border-[#E7D1AE] bg-[#FBF5EB] px-4 py-3 text-[14px] font-semibold text-[#9A5B00]">
          <WifiOff className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Reconnect to post receipts or issues.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { key: "other_in", title: "Other Receipt", desc: "Non-trade stock in" },
          { key: "consume", title: "Internal Issue", desc: "Use or consume stock" },
          { key: "supplier", title: "Supplier Receipt", desc: "Purchase delivery" },
          { key: "sell", title: "Sell Now", desc: "Quick sales invoice" },
        ].map((p) => {
          const active = purpose === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setPurpose(p.key as typeof purpose)}
              className={`rounded-[6px] border p-4 text-left transition-all duration-150 cursor-pointer ${
                active
                  ? "border-[#0F4C81] bg-[#EEF3F8] shadow-[0_0_0_1px_#0F4C81]"
                  : "border-[#E2E2DD] bg-[#FFFFFF] hover:border-[#C9C9C2]"
              }`}
            >
              <p className={`text-[14px] font-bold ${active ? "text-[#0F4C81]" : "text-[#141517]"}`}>
                {p.title}
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-[#5A5F66]">{p.desc}</p>
            </button>
          );
        })}
      </div>

      {purpose === "supplier" ? (
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-6">
          <h2 className="type-subheading">Receive supplier deliveries</h2>
          <p className="mt-1.5 text-[14px] font-medium text-[#5A5F66]">
            Keep supplier challans, inspection hold splits, and payable bills linked properly without
            double-counting stock.
          </p>
          <Link
            href="/app/p02-receive"
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63]"
          >
            Open Receive Goods <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>
      ) : purpose === "sell" ? (
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-6">
          <h2 className="type-subheading">Direct sales &amp; invoicing</h2>
          <p className="mt-1.5 text-[14px] font-medium text-[#5A5F66]">
            Sell Now updates stock and creates the invoice in one step. When offline, save a
            dispatch challan first.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/app/s06-invoice"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63]"
            >
              Open Invoices / Sell Now
            </Link>
            <Link
              href="/app/s05-dispatch"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-5 text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8]"
            >
              Dispatch Challan
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="type-subheading">
              {purpose === "other_in" ? "Quick Non-Trade Receipt" : "Quick Internal Issue"}
            </h2>
            <StatusPill tone={online ? "success" : "warning"}>
              {online ? "Posts live" : "Saves on device"}
            </StatusPill>
          </div>

          {items.length === 0 ? (
            <p className="rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-4 text-[14px] font-medium text-[#5A5F66]">
              No items exist yet.{" "}
              <Link href="/app/m01-item" className="font-bold text-[#0F4C81] underline">
                Create your first item
              </Link>{" "}
              first.
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="quick-item" className="ds-label">Item *</label>
              <select id="quick-item" required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control mt-1.5 w-full">
                <option value="">Select item...</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.sku}) [{it.unit_symbol}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quick-location" className="ds-label">Sellable location *</label>
              <select id="quick-location" required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="ds-control mt-1.5 w-full">
                <option value="">Select location...</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name ?? l.code} ({l.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quick-quantity" className="ds-label">Quantity *</label>
              <input id="quick-quantity" required type="number" step="0.000001" min="0.000001" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="10" className="ds-control mt-1.5 w-full tabular-nums" />
            </div>
            {purpose === "other_in" && (
              <div>
                <label htmlFor="quick-cost" className="ds-label">Unit cost (INR) *</label>
                <input id="quick-cost" required type="number" step="0.000001" min="0" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="60.00" className="ds-control mt-1.5 w-full tabular-nums" />
              </div>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="quick-reason" className="ds-label">Reason / reference *</label>
              <input id="quick-reason" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder={purpose === "other_in" ? "Found stock / sample receipt" : "Workshop floor usage"} className="ds-control mt-1.5 w-full" />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={busy || !itemId}
              className="min-h-[46px] rounded-[5px] bg-[#0F4C81] px-6 text-[15px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Posting..." : online ? "Review & post" : "Save on device"}
            </button>
          </div>
        </form>
      )}

      {result && (
        <div
          className={`flex items-start gap-3 rounded-[6px] border p-4 text-[14px] ${
            result.status === "applied"
              ? "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81]"
              : result.status === "queued"
                ? "border-[#E7D1AE] bg-[#FBF5EB] text-[#9A5B00]"
                : "border-[#F0C9C6] bg-[#FDF2F1] text-[#911C13]"
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} />
          <div>
            <p className="font-bold">
              {result.status === "applied"
                ? `Confirmed: ${result.number}`
                : result.status === "queued"
                  ? `Saved on device: ${result.number}`
                  : "Rejected / Conflict"}
            </p>
            {result.message ? <p className="mt-0.5 font-medium text-[#22252A]">{result.message}</p> : null}
          </div>
        </div>
      )}
    </div>
  );
}
