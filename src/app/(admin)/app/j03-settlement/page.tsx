"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Order { doc_id: string; number: string; processor_name: string; item_name: string; sent_qty: string; processed_eq: string; scrap_qty: string; loss_qty: string; pending_qty: string; state: string }

export default function JobWorkSettlementPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/jobwork");
    const j = (await r.json()) as { orders?: Order[] };
    setOrders(j.orders ?? []);
  }, []);

  useScheduledLoad(load);

  async function close(outwardDocId: string) {
    const res = await fetch("/api/v1/jobwork", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "close", outwardDocId }) });
    const j = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok || !j.ok) { toast.error("Cannot close challan", j.message); return; }
    toast.success("Job work challan closed");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="J03" title="Pending materials & settlement" subtitle="Closure is blocked until remaining equivalent input at the processor equals zero." offlineMode="Online" />
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Challan</th><th className="px-5 py-3.5">Processor</th><th className="px-5 py-3.5 text-right">Sent</th><th className="px-5 py-3.5 text-right">Processed</th><th className="px-5 py-3.5 text-right">Scrap/Loss</th><th className="px-5 py-3.5 text-right">Pending</th><th className="px-5 py-3.5">State</th><th className="px-5 py-3.5"></th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {orders.length === 0 ? <tr><td colSpan={8} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No job work challans yet.</td></tr> : orders.map((o) => (
              <tr key={o.doc_id} className="hover:bg-[#FAFAF8] transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px]">{o.number}</td>
                <td className="px-5 py-3.5">{o.processor_name}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(o.sent_qty)}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(o.processed_eq)}</td>
                <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(Number(o.scrap_qty) + Number(o.loss_qty))}</td>
                <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-[#B42318]">{formatQtyDisplay(o.pending_qty)}</td>
                <td className="px-5 py-3.5"><StatusPill tone={o.state === "closed" ? "success" : "warning"}>{o.state}</StatusPill></td>
                <td className="px-5 py-3.5 text-right">{o.state !== "closed" && <button type="button" onClick={() => void close(o.doc_id)} className="text-[13px] font-bold text-[#0F4C81] hover:text-[#0B3A63] hover:underline cursor-pointer">Close challan</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
