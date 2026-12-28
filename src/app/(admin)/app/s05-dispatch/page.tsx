"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";

interface Opt {
  id: string;
  name?: string;
  customer?: boolean;
  sales_rate?: string | null;
}
interface Doc {
  id: string;
  kind: string;
  state: string;
  number: string;
  business_date: string;
  party_name: string | null;
  total_qty: string;
}

export default function DispatchPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("");
  const [rate, setRate] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([
      fetch("/api/v1/sales"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "dispatch" || d.kind === "sell_now"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, warehouseId, itemId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) =>
      [d.number, d.party_name, d.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [docs, search]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dispatch_post", partyId, warehouseId, itemId, qty, rate }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Dispatch failed", j.message);
        return;
      }
      toast.success("Dispatch posted", j.number);
      setQty("");
      setRate("");
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="S05"
        title="Dispatch & Challans"
        subtitle="Record goods leaving your warehouse — invoice separately without deducting stock twice."
        offlineMode="Queue"
        actions={
          <Link
            href="/app/s06-invoice"
            className="inline-flex min-h-[40px] items-center rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 text-[13px] font-semibold text-[#22252A] hover:bg-[#FAFAF8]"
          >
            Invoices →
          </Link>
        }
      />

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Dispatches"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search challan # or customer…"
          primaryLabel="New dispatch"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={docs.length === 0 ? "No dispatches yet" : "No matching dispatches"}
            description="Record outgoing shipments and delivery challans."
            actionLabel="New dispatch"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Challan #</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Qty</th>
                  <th className="px-5 py-3">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((d) => (
                  <tr key={d.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {d.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                      {d.party_name || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{d.business_date}</td>
                    <td className="px-5 py-3.5 text-right font-semibold">
                      {formatQtyDisplay(d.total_qty)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone="success">
                        {d.kind === "sell_now" ? "Sell Now" : "Challan"}
                      </StatusPill>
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
        title="New Dispatch / Challan"
        subtitle="Deducts stock once when goods leave your warehouse."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Customer" required>
                <select
                  required
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  <option value="">Choose customer…</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </FieldBox>
              <FieldBox label="Warehouse" required>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </FieldBox>
            </div>
            <FieldBox label="Item" required>
              <select
                required
                value={itemId}
                onChange={(e) => {
                  const id = e.target.value;
                  setItemId(id);
                  const it = items.find((x) => x.id === id);
                  if (it?.sales_rate) setRate(String(Number(it.sales_rate)));
                }}
                className="ds-control w-full text-[14px]"
              >
                <option value="">Choose item…</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </FieldBox>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Quantity" required>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="Enter quantity"
                  className="ds-control w-full text-[14px] tabular-nums"
                />
              </FieldBox>
              <FieldBox label="Unit rate (₹)" required>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="0.00"
                  className="ds-control w-full text-[14px] tabular-nums"
                />
              </FieldBox>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !partyId || !itemId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Posting…" : "Post dispatch"}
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
