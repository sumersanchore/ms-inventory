"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { useRouter } from "next/navigation";
import { PageHeader, EmptyState, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Shortage {
  id: string;
  item_id: string;
  sku: string;
  item_name: string;
  unit_symbol: string;
  warehouse_name: string;
  reorder_level: string;
  target_level: string;
  available_qty: string;
  suggested_qty: string;
  supplier_id: string | null;
  supplier_name: string | null;
  unit_rate: string;
}

export default function ReplenishmentPage() {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState<Shortage[]>([]);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/replenishment");
    const j = (await r.json()) as { shortages?: Shortage[] };
    setRows(j.shortages ?? []);
  }, []);

  useScheduledLoad(load);

  async function draftPos() {
    const eligible = rows.filter((r) => Number(r.suggested_qty) > 0);
    if (!eligible.length) return;
    const res = await fetch("/api/v1/replenishment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: eligible.map((r) => ({ itemId: r.item_id, supplierId: r.supplier_id, qty: r.suggested_qty, rate: r.unit_rate })),
      }),
    });
    const j = (await res.json()) as { ok?: boolean; created?: { number: string }[] };
    if (!res.ok || !j.ok) { toast.error("Failed to create draft POs"); return; }
    toast.success("Draft POs created", (j.created ?? []).map((c) => c.number).join(", "));
    router.push("/app/p01-order");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="I09"
        title="Replenishment"
        subtitle="Items at or below reorder threshold, ready to convert into supplier-grouped draft Purchase Orders."
        offlineMode="Cached"
        actions={
          <button type="button" disabled={rows.length === 0} onClick={() => void draftPos()} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50 disabled:opacity-50">
            Draft purchase orders
          </button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="No shortages detected" description="Configure reorder rules in M02 (Item purchasing & pricing) to monitor stock replenishment triggers." />
      ) : (
        <div className="ds-table-wrap">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
              <tr><th className="px-5 py-3.5">Item</th><th className="px-5 py-3.5">Warehouse</th><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5 text-right">Available</th><th className="px-5 py-3.5 text-right">Reorder</th><th className="px-5 py-3.5 text-right">Suggested PO</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="px-5 py-3.5 font-medium">{r.item_name} <span className="font-mono text-[11px] text-[#64748B]">{r.sku}</span></td>
                  <td className="px-5 py-3.5">{r.warehouse_name}</td>
                  <td className="px-5 py-3.5">{r.supplier_name ?? "Unassigned"}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-[#D32F2F] font-medium">{formatQtyDisplay(r.available_qty)}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(r.reorder_level)}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-[#0057A8]">{formatQtyDisplay(r.suggested_qty)} {r.unit_symbol}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
