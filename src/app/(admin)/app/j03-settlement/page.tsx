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
    <div className="space-y-5">
      <PageHeader screenId="J03" title="Pending materials & settlement" subtitle="Closure is blocked until remaining equivalent input at the processor equals zero." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Challan</th><th className="px-4 py-2.5">Processor</th><th className="px-4 py-2.5 text-right">Sent</th><th className="px-4 py-2.5 text-right">Processed</th><th className="px-4 py-2.5 text-right">Scrap/Loss</th><th className="px-4 py-2.5 text-right">Pending</th><th className="px-4 py-2.5">State</th><th className="px-4 py-2.5"></th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {orders.length === 0 ? <tr><td colSpan={8} className="px-4 py-6 text-center text-[#526579]">No job work challans yet.</td></tr> : orders.map((o) => (
              <tr key={o.doc_id}>
                <td className="px-4 py-2.5 font-mono text-[12px]">{o.number}</td>
                <td className="px-4 py-2.5">{o.processor_name}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(o.sent_qty)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(o.processed_eq)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(Number(o.scrap_qty) + Number(o.loss_qty))}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#A12222]">{formatQtyDisplay(o.pending_qty)}</td>
                <td className="px-4 py-2.5"><StatusPill tone={o.state === "closed" ? "success" : "warning"}>{o.state}</StatusPill></td>
                <td className="px-4 py-2.5 text-right">{o.state !== "closed" && <button type="button" onClick={() => void close(o.doc_id)} className="text-[12px] font-medium text-[#0859B6] hover:underline">Close challan</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
