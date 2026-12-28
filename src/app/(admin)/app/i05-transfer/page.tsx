"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";

interface Opt {
  id: string;
  sku?: string;
  name?: string;
  code?: string;
  bucket?: string;
}
interface Transfer {
  id: string;
  number: string;
  state: string;
  business_date: string;
  sku: string;
  item_name: string;
  shipped_qty: string;
  received_qty: string;
  snapshot: { toLocationId?: string };
}

export default function TransferPage() {
  const toast = useToast();
  const [items, setItems] = useState<Opt[]>([]);
  const [locations, setLocations] = useState<Opt[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");

  const [itemId, setItemId] = useState("");
  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [tr, br] = await Promise.all([
      fetch("/api/v1/stock/movements"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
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

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      if (chip === "open" && t.state === "closed") return false;
      if (chip === "closed" && t.state !== "closed") return false;
      if (!q) return true;
      return [t.number, t.item_name, t.sku].some((v) => v?.toLowerCase().includes(q));
    });
  }, [transfers, chip, search]);

  const inTransitCount = transfers.filter((t) => t.state !== "closed").length;

  async function ship(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "transfer_ship", itemId, fromLocationId, toLocationId, qty }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Transfer failed", j.message);
        return;
      }
      toast.success("Transfer dispatched", j.number);
      setQty("");
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function receive(t: Transfer) {
    const rem = Number(t.shipped_qty) - Number(t.received_qty);
    const res = await fetch("/api/v1/stock/movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "transfer_receive",
        transferDocId: t.id,
        toLocationId: t.snapshot.toLocationId ?? locations[0]?.id,
        qty: String(rem),
      }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) {
      toast.error("Receipt failed", j.message);
      return;
    }
    toast.success("Transfer received", j.number);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="I05"
        title="Transfers"
        subtitle="Move stock between warehouses or bins and track items in transit."
        offlineMode="Queue"
      />

      <div className="grid grid-cols-2 gap-3">
        <MiniStat label="Total Transfers" value={transfers.length} />
        <MiniStat label="In Transit" value={inTransitCount} tone="warning" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Stock Transfers"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search transfer # or item…"
          primaryLabel="New transfer"
          onPrimary={() => setOpen(true)}
          chips={[
            { id: "all", label: "All", count: transfers.length },
            { id: "open", label: "In Transit", count: inTransitCount },
            { id: "closed", label: "Completed", count: transfers.length - inTransitCount },
          ]}
          activeChip={chip}
          onChip={setChip}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={transfers.length === 0 ? "No transfers yet" : "No matching transfers"}
            description="Move stock safely between warehouses with in-transit tracking."
            actionLabel="New transfer"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Transfer #</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3 text-right">Shipped</th>
                  <th className="px-5 py-3 text-right">Received</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((t) => (
                  <tr key={t.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {t.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">{t.item_name}</td>
                    <td className="px-5 py-3.5 text-right">{formatQtyDisplay(t.shipped_qty)}</td>
                    <td className="px-5 py-3.5 text-right">{formatQtyDisplay(t.received_qty)}</td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone={t.state === "closed" ? "success" : "warning"}>
                        {t.state === "closed" ? "Completed" : "In Transit"}
                      </StatusPill>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {t.state !== "closed" && (
                        <button
                          type="button"
                          onClick={() => void receive(t)}
                          className="text-[13px] font-bold text-[#0F4C81] hover:underline cursor-pointer"
                        >
                          Receive remaining
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FormDrawer
        open={open}
        title="New Stock Transfer"
        subtitle="Dispatch stock from one location to another."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={ship} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <FieldBox label="Item" required>
              <select
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                className="ds-control w-full text-[14px]"
              >
                <option value="">Choose item…</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} {i.sku ? `(${i.sku})` : ""}
                  </option>
                ))}
              </select>
            </FieldBox>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="From location" required>
                <select
                  value={fromLocationId}
                  onChange={(e) => setFromLocationId(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name ?? l.code}
                    </option>
                  ))}
                </select>
              </FieldBox>
              <FieldBox label="To location" required>
                <select
                  value={toLocationId}
                  onChange={(e) => setToLocationId(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name ?? l.code}
                    </option>
                  ))}
                </select>
              </FieldBox>
            </div>
            {fromLocationId && fromLocationId === toLocationId && (
              <p className="text-[12px] font-semibold text-[#911C13]">
                Choose two different locations to transfer stock.
              </p>
            )}
            <FieldBox label="Quantity" required>
              <input
                required
                type="number"
                step="0.000001"
                min="0.000001"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="Enter quantity"
                className="ds-control w-full text-[14px] tabular-nums"
              />
            </FieldBox>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !itemId || fromLocationId === toLocationId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Dispatching…" : "Dispatch transfer"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-[5px] border border-[#E2E2DD] bg-white px-4 text-[14px] font-semibold text-[#334155] hover:bg-[#FAFAF8] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </FormDrawer>
    </div>
  );
}
