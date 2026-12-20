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
    <div className="space-y-6">
      <PageHeader screenId="P03" title="Quality inspection" subtitle="Release passed stock from Inspection Hold to Sellable without double-valuing inventory." offlineMode="Queue" />
      <form onSubmit={save} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={grnId} onChange={(e) => setGrnId(e.target.value)} className="sm:col-span-2 ds-control text-[14px]">
          <option value="">Select GRN...</option>
          {grns.map((g) => <option key={g.id} value={g.id}>{g.number} · {g.party_name}</option>)}
        </select>
        <input required type="number" step="0.01" min="0" value={passedQty} onChange={(e) => setPassedQty(e.target.value)} placeholder="Passed qty" className="ds-control text-[14px] tabular-nums" />
        <input required type="number" step="0.01" min="0" value={rejectedQty} onChange={(e) => setRejectedQty(e.target.value)} placeholder="Rejected qty" className="ds-control text-[14px] tabular-nums" />
        <button type="submit" disabled={!grnId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Save inspection</button>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Inspection notes / tolerance readings" className="sm:col-span-2 lg:col-span-5 ds-control text-[14px]" />
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr><th className="px-5 py-3.5">GRN</th><th className="px-5 py-3.5">Item</th><th className="px-5 py-3.5 text-right">Passed</th><th className="px-5 py-3.5 text-right">Rejected</th><th className="px-5 py-3.5">Disposition</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {insps.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">No inspections recorded yet.</td></tr> : insps.map((i) => (
              <tr key={i.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{i.doc_number}</td><td className="px-5 py-3.5 font-medium">{i.item_name}</td><td className="px-5 py-3.5 text-right tabular-nums text-[#11664D]">{formatQtyDisplay(i.passed_qty)}</td><td className="px-5 py-3.5 text-right tabular-nums text-[#D32F2F]">{formatQtyDisplay(i.rejected_qty)}</td><td className="px-5 py-3.5"><StatusPill tone={i.disposition === "pass" ? "success" : "warning"}>{i.disposition}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
