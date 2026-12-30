"use client";

import React, { useCallback, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";

interface Opt {
  id: string;
  name?: string;
  sku?: string;
  supplier?: boolean;
}
interface Doc {
  id: string;
  kind: string;
  number: string;
  business_date: string;
  party_name: string | null;
  total_qty: string;
}

export default function PurchaseReturnPage() {
  const toast = useToast();
  const [returns, setReturns] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [sourceBucket, setSourceBucket] = useState<"hold" | "sellable">("hold");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("");
  const [rate, setRate] = useState("");
  const [reason, setReason] = useState("Quality rejection return");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([
      fetch("/api/v1/purchases"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setReturns((pj.documents ?? []).filter((d) => d.kind === "purchase_return"));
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
    if (!q) return returns;
    return returns.filter((r) =>
      [r.number, r.party_name, r.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [returns, search]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "return_post",
          partyId,
          warehouseId,
          sourceBucket,
          itemId,
          qty,
          rate,
          reason,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Return failed", j.message);
        return;
      }
      toast.success("Purchase return posted", j.number);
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
        screenId="P05"
        title="Purchase Returns"
        subtitle="Send rejected or excess goods back to suppliers."
        offlineMode="Queue"
      />

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Returns"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search return # or supplier…"
          primaryLabel="New return"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={returns.length === 0 ? "No purchase returns yet" : "No matching returns"}
            description="Return damaged or rejected supplier material from hold or sellable stock."
            actionLabel="New return"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Return #</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Qty</th>
                  <th className="px-5 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((r) => (
                  <tr key={r.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {r.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                      {r.party_name || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{r.business_date}</td>
                    <td className="px-5 py-3.5 text-right font-bold">
                      {formatQtyDisplay(r.total_qty)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <a
                        href={whatsAppShareUrl(
                          null,
                          `Purchase Return (Debit Note): ${r.number}\nSupplier: ${r.party_name ?? "-"}\nQty: ${formatQtyDisplay(r.total_qty)}\nDate: ${r.business_date}`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share on WhatsApp"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E2E2DD] text-[#11664D] hover:bg-[#EDF7F3]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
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
        title="New Purchase Return"
        subtitle="Deduct returned goods from QC Hold or Sellable stock."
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

            <FieldBox label="Return from" required>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "hold", label: "QC Hold Stock" },
                    { id: "sellable", label: "Sellable Stock" },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSourceBucket(b.id)}
                    className={`min-h-[42px] rounded-[11px] border text-[13px] font-bold transition cursor-pointer ${
                      sourceBucket === b.id
                        ? "border-[#0F4C81] bg-[#EEF3F8] text-[#0F4C81]"
                        : "border-[#E2E2DD] bg-[#FAFAF8] text-[#4B5057] hover:bg-white"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </FieldBox>

            <FieldBox label="Item" required>
              <select
                required
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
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

            <FieldBox label="Reason" required>
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="ds-control w-full text-[14px]"
              />
            </FieldBox>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !partyId || !itemId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Posting…" : "Post return"}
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
