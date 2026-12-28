"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";

interface Opt {
  id: string;
  name?: string;
  sku?: string;
  supplier?: boolean;
  purchase_rate?: string | null;
}
interface Doc {
  id: string;
  kind: string;
  state: string;
  number: string;
  business_date: string;
  party_name: string | null;
  external_ref: string | null;
  total_qty: string;
  total_amount: string;
}

export default function GoodsReceiptPage() {
  const toast = useToast();
  const [grns, setGrns] = useState<Doc[]>([]);
  const [pos, setPos] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [poDocId, setPoDocId] = useState("");
  const [externalRef, setExternalRef] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("");
  const [rate, setRate] = useState("");
  const [sendToHold, setSendToHold] = useState(true);
  const [trackingCode, setTrackingCode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([
      fetch("/api/v1/purchases"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setGrns((pj.documents ?? []).filter((d) => d.kind === "grn"));
    setPos((pj.documents ?? []).filter((d) => d.kind === "purchase_order" && d.state !== "closed"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, warehouseId, itemId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return grns;
    return grns.filter((g) =>
      [g.number, g.party_name, g.external_ref, g.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [grns, search]);

  const totalValue = useMemo(
    () => grns.reduce((s, g) => s + (Number(g.total_amount) || 0), 0),
    [grns],
  );
  const lineTotal = (Number(qty) || 0) * (Number(rate) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grn_receive",
          partyId,
          warehouseId,
          poDocId: poDocId || null,
          externalRef: externalRef || undefined,
          sendToHold,
          lines: [{ itemId, qty, rate, ...(trackingCode ? { trackingCode } : {}) }],
        }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Could not receive goods", j.message);
        return;
      }
      toast.success(
        "Goods received",
        `${j.number}${sendToHold ? " → Sent to QC Hold" : " → Added to Sellable Stock"}`,
      );
      setExternalRef("");
      setTrackingCode("");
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
        screenId="P02"
        title="Receive Goods"
        subtitle="Record material arriving from suppliers into stock or quality check hold."
        offlineMode="Queue"
        actions={
          <Link
            href="/app/p03-inspect"
            className="inline-flex min-h-[40px] items-center rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 text-[13px] font-semibold text-[#22252A] hover:bg-[#FAFAF8]"
          >
            Inspect (QC) →
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <MiniStat label="Total Receipts" value={grns.length} />
        <MiniStat label="Open POs" value={pos.length} tone="primary" />
        <MiniStat label="Received Value" value={formatInr(totalValue)} tone="success" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Goods Receipts"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search receipt #, supplier, challan…"
          primaryLabel="Receive goods"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={grns.length === 0 ? "No goods received yet" : "No matching receipts"}
            description="Record incoming supplier deliveries to update warehouse stock."
            actionLabel="Receive goods"
            onAction={() => setOpen(true)}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-[14px] tabular-nums">
                <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                  <tr>
                    <th className="px-5 py-3">Receipt #</th>
                    <th className="px-5 py-3">Supplier</th>
                    <th className="px-5 py-3">Challan Ref</th>
                    <th className="px-5 py-3 text-right">Qty</th>
                    <th className="px-5 py-3 text-right">Value</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2DD]">
                  {visible.map((g) => (
                    <tr key={g.id} className="transition hover:bg-[#FAFAF8]">
                      <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                        {g.number}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                        {g.party_name || "—"}
                      </td>
                      <td className="px-5 py-3.5 text-[#5A5F66]">{g.external_ref ?? "—"}</td>
                      <td className="px-5 py-3.5 text-right font-semibold">
                        {formatQtyDisplay(g.total_qty)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[#141517]">
                        {formatInr(g.total_amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill tone="success">{g.state}</StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E2DD] sm:hidden">
              {visible.map((g) => (
                <div key={g.id} className="space-y-1.5 p-4 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] font-bold text-[#141517]">
                      {g.number}
                    </span>
                    <StatusPill tone="success">{g.state}</StatusPill>
                  </div>
                  <div className="text-[14px] font-semibold text-[#22252A]">
                    {g.party_name || "—"}
                  </div>
                  <div className="flex justify-between text-[13px] text-[#5A5F66]">
                    <span>Qty {formatQtyDisplay(g.total_qty)}</span>
                    <strong className="text-[#141517]">{formatInr(g.total_amount)}</strong>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <FormDrawer
        open={open}
        title="Receive Supplier Goods"
        subtitle="Post incoming stock straight to Sellable or Quality Check Hold."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Supplier" required>
                <select
                  required
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  <option value="">Choose supplier…</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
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

            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Link Purchase Order" hint="Optional">
                <select
                  value={poDocId}
                  onChange={(e) => setPoDocId(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  <option value="">Direct receipt (no PO)</option>
                  {pos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.number} · {p.party_name}
                    </option>
                  ))}
                </select>
              </FieldBox>
              <FieldBox label="Supplier challan / DC no." hint="Optional">
                <input
                  value={externalRef}
                  onChange={(e) => setExternalRef(e.target.value)}
                  placeholder="e.g. DC-402"
                  className="ds-control w-full text-[14px]"
                />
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
                  if (it?.purchase_rate) setRate(String(Number(it.purchase_rate)));
                }}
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
              <FieldBox label="Quantity received" required>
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
              <FieldBox label="Unit cost (₹)" required>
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

            <FieldBox label="Batch / Serial number" hint="If tracked">
              <input
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Optional lot or serial"
                className="ds-control w-full font-mono text-[14px]"
              />
            </FieldBox>

            <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-3.5 text-[13px] font-semibold text-[#22252A]">
              <input
                type="checkbox"
                checked={sendToHold}
                onChange={(e) => setSendToHold(e.target.checked)}
                className="h-4 w-4 accent-[#0F4C81]"
              />
              Send to Quality Check (Hold) before using
            </label>

            <div className="flex items-center justify-between rounded-[5px] bg-[#FAFAF8] p-3.5 tabular-nums">
              <span className="text-[13px] font-semibold text-[#5A5F66]">Receipt value</span>
              <span className="text-[18px] font-extrabold text-[#141517]">
                {formatInr(lineTotal)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !partyId || !itemId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Posting…" : "Post receipt"}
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
