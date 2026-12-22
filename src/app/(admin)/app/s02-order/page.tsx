"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; name?: string; customer?: boolean }
interface Doc { id: string; kind: string; state: string; number: string; business_date: string; party_name: string | null; total_qty: string; total_amount: string }

export default function SalesOrderPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("0");
  const [reserveStock, setReserveStock] = useState(true);

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([fetch("/api/v1/sales"), fetch("/api/v1/meta/bootstrap")]);
    const sj = (await sr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    setDocs((sj.documents ?? []).filter((d) => d.kind === "sale_order"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [partyId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "order_confirm", partyId, warehouseId, reserveStock, lines: [{ itemId, qty, rate, taxRate: 18 }] }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; reservedQty?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Order failed", j.message); return; }
    toast.success("Sales order confirmed", `${j.number} · Reserved ${j.reservedQty ?? 0}`);
    void load();
  }

  const lineTotal = (Number(qty) || 0) * (Number(rate) || 0);

  return (
    <div className="space-y-6">
      <PageHeader screenId="S02" title="Sales orders" offlineMode="Queue" />

      <form onSubmit={submit} className="space-y-5 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="so-customer" className="ds-label">Customer *</label>
              {customers.length === 0 && (
                <Link href="/app/m08-parties?role=customer" className="text-[12px] font-semibold text-[#0057A8] hover:underline">+ Add customer</Link>
              )}
            </div>
            <select id="so-customer" required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="ds-control w-full text-[14px]">
              <option value="">Select customer...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="so-warehouse" className="ds-label mb-1.5">Warehouse</label>
            <select id="so-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control w-full text-[14px]">
              <option value="">Select warehouse...</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="so-item" className="ds-label">Item *</label>
              {items.length === 0 && (
                <Link href="/app/m01-item" className="text-[12px] font-semibold text-[#0057A8] hover:underline">+ Add item</Link>
              )}
            </div>
            <select id="so-item" required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control w-full text-[14px]">
              <option value="">Select item...</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="so-qty" className="ds-label mb-1.5">Quantity *</label>
            <input id="so-qty" required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" className="ds-control w-full text-[14px] tabular-nums" />
          </div>

          <div>
            <label htmlFor="so-rate" className="ds-label mb-1.5">Unit rate (₹) *</label>
            <input id="so-rate" required type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0.00" className="ds-control w-full text-[14px] tabular-nums" />
          </div>

          <div className="flex flex-col justify-end">
            <p className="text-[12px] font-semibold text-[#64748B]">Line total (excl. tax)</p>
            <p className="text-[20px] font-extrabold tracking-[-0.03em] text-[#0F172A] tabular-nums">{formatInr(lineTotal)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-[14px] font-medium text-[#1E293B]">
            <input type="checkbox" checked={reserveStock} onChange={(e) => setReserveStock(e.target.checked)} />
            Reserve available stock immediately
          </label>
          <button
            type="submit"
            disabled={!partyId || !itemId}
            className="min-h-[44px] cursor-pointer rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50"
          >
            Confirm order
          </button>
        </div>
      </form>

      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr>
              <th className="px-5 py-3.5">SO</th>
              <th className="px-5 py-3.5">Customer</th>
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5 text-right">Qty</th>
              <th className="px-5 py-3.5 text-right">Total</th>
              <th className="px-5 py-3.5">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {docs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center font-medium text-[#64748B]">
                  No sales orders yet.
                </td>
              </tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id} className="transition-colors hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 font-mono text-[12px]">{d.number}</td>
                  <td className="px-5 py-3.5">{d.party_name}</td>
                  <td className="px-5 py-3.5">{d.business_date}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(d.total_qty)}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{formatInr(d.total_amount)}</td>
                  <td className="px-5 py-3.5"><StatusPill tone="primary">{d.state}</StatusPill></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
