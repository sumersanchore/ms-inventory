"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Doc { id: string; kind: string; number: string; party_name: string | null; snapshot: { warehouseId?: string }; lines: { id: string; item_id: string; name: string; qty: string }[] | null }
interface Insp { id: string; doc_number: string; item_name: string; passed_qty: string; rejected_qty: string; disposition: string; inspected_at: string }

export default function InspectionPage() {
  const toast = useToast();
  const [grns, setGrns] = useState<Doc[]>([]);
  const [insps, setInsps] = useState<Insp[]>([]);
  const [grnId, setGrnId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [passedQty, setPassedQty] = useState("55");
  const [rejectedQty, setRejectedQty] = useState("5");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([fetch("/api/v1/purchases"), fetch("/api/v1/meta/bootstrap")]);
    const pj = (await pr.json()) as { documents?: Doc[]; inspections?: Insp[] };
    const bj = (await br.json()) as { warehouses?: { id: string; name: string }[] };
    const g = (pj.documents ?? []).filter((d) => d.kind === "grn");
    setGrns(g);
    setInsps(pj.inspections ?? []);
    if (g[0] && !grnId) setGrnId(g[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
  }, [grnId, warehouseId]);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const g = grns.find((x) => x.id === grnId);
    const line = g?.lines?.[0];
    if (!g || !line) { toast.error("Select a GRN with lines."); return; }
    const res = await fetch("/api/v1/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "inspect",
        grnDocId: g.id,
        warehouseId: g.snapshot?.warehouseId ?? warehouseId,
        itemId: line.item_id,
        sourceLineId: line.id,
        passedQty,
        rejectedQty,
        notes,
      }),
    });
    const j = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok || !j.ok) { toast.error("Inspection failed", j.message); return; }
    toast.success("Inspection saved", `Passed qty released from Hold to Sellable.`);
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="P03" title="Quality inspection" subtitle="Release passed stock from Inspection Hold to Sellable without double-valuing inventory." offlineMode="Queue" />
      <form onSubmit={save} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <select required value={grnId} onChange={(e) => setGrnId(e.target.value)} className="sm:col-span-2 h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          <option value="">Select GRN...</option>
          {grns.map((g) => <option key={g.id} value={g.id}>{g.number} · {g.party_name}</option>)}
        </select>
        <input required type="number" step="0.01" min="0" value={passedQty} onChange={(e) => setPassedQty(e.target.value)} placeholder="Passed qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        <input required type="number" step="0.01" min="0" value={rejectedQty} onChange={(e) => setRejectedQty(e.target.value)} placeholder="Rejected qty" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
        <button type="submit" disabled={!grnId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save inspection</button>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Inspection notes / tolerance readings" className="sm:col-span-2 lg:col-span-5 h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">GRN</th><th className="px-4 py-2.5">Item</th><th className="px-4 py-2.5 text-right">Passed</th><th className="px-4 py-2.5 text-right">Rejected</th><th className="px-4 py-2.5">Disposition</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {insps.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No inspections recorded yet.</td></tr> : insps.map((i) => (
              <tr key={i.id}><td className="px-4 py-2.5 font-mono text-[12px]">{i.doc_number}</td><td className="px-4 py-2.5 font-medium">{i.item_name}</td><td className="px-4 py-2.5 text-right tabular-nums text-[#11664D]">{formatQtyDisplay(i.passed_qty)}</td><td className="px-4 py-2.5 text-right tabular-nums text-[#A12222]">{formatQtyDisplay(i.rejected_qty)}</td><td className="px-4 py-2.5"><StatusPill tone={i.disposition === "pass" ? "success" : "warning"}>{i.disposition}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
