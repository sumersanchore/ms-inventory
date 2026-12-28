"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";

interface Doc {
  id: string;
  kind: string;
  number: string;
  party_name: string | null;
  snapshot: { warehouseId?: string };
  lines: { id: string; item_id: string; name: string; qty: string }[] | null;
}
interface Insp {
  id: string;
  doc_number: string;
  item_name: string;
  passed_qty: string;
  rejected_qty: string;
  disposition: string;
  inspected_at: string;
}

export default function InspectionPage() {
  const toast = useToast();
  const [grns, setGrns] = useState<Doc[]>([]);
  const [insps, setInsps] = useState<Insp[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [grnId, setGrnId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [passedQty, setPassedQty] = useState("");
  const [rejectedQty, setRejectedQty] = useState("0");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([
      fetch("/api/v1/purchases"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const pj = (await pr.json()) as { documents?: Doc[]; inspections?: Insp[] };
    const bj = (await br.json()) as { warehouses?: { id: string; name: string }[] };
    const g = (pj.documents ?? []).filter((d) => d.kind === "grn");
    setGrns(g);
    setInsps(pj.inspections ?? []);
    if (g[0] && !grnId) setGrnId(g[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
  }, [grnId, warehouseId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return insps;
    return insps.filter((i) =>
      [i.doc_number, i.item_name, i.disposition].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [insps, search]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const g = grns.find((x) => x.id === grnId);
    const line = g?.lines?.[0];
    if (!g || !line) {
      toast.error("Select a receipt with items.");
      return;
    }
    setBusy(true);
    try {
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
          rejectedQty: rejectedQty || "0",
          notes,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Inspection failed", j.message);
        return;
      }
      toast.success("Inspection saved", "Passed quantity released to sellable stock.");
      setPassedQty("");
      setRejectedQty("0");
      setNotes("");
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="P03"
        title="Quality Inspection"
        subtitle="Check received goods and move passed stock from Hold to Sellable."
        offlineMode="Queue"
      />

      <div className="grid grid-cols-2 gap-3">
        <MiniStat label="Receipts to Check" value={grns.length} tone="primary" />
        <MiniStat label="Inspections Done" value={insps.length} tone="success" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Inspections"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search receipt # or item…"
          primaryLabel="New inspection"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={insps.length === 0 ? "No inspections yet" : "No matching inspections"}
            description="Record passed and rejected quantities for received goods."
            actionLabel="New inspection"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Receipt #</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3 text-right">Passed</th>
                  <th className="px-5 py-3 text-right">Rejected</th>
                  <th className="px-5 py-3">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((i) => (
                  <tr key={i.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {i.doc_number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">{i.item_name}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#0F4C81]">
                      {formatQtyDisplay(i.passed_qty)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#911C13]">
                      {formatQtyDisplay(i.rejected_qty)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone={i.disposition === "pass" ? "success" : "warning"}>
                        {i.disposition}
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
        title="Record Quality Inspection"
        subtitle="Release approved units from Hold to Sellable stock."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <FieldBox label="Goods Receipt" required>
              <select
                required
                value={grnId}
                onChange={(e) => setGrnId(e.target.value)}
                className="ds-control w-full text-[14px]"
              >
                <option value="">Choose receipt…</option>
                {grns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.number} · {g.party_name}
                  </option>
                ))}
              </select>
            </FieldBox>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Passed qty" required>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={passedQty}
                  onChange={(e) => setPassedQty(e.target.value)}
                  placeholder="0"
                  className="ds-control w-full text-[14px] tabular-nums"
                />
              </FieldBox>
              <FieldBox label="Rejected qty" required>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={rejectedQty}
                  onChange={(e) => setRejectedQty(e.target.value)}
                  placeholder="0"
                  className="ds-control w-full text-[14px] tabular-nums"
                />
              </FieldBox>
            </div>
            <FieldBox label="Notes" hint="Optional">
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Quality checks or defect notes"
                className="ds-control w-full text-[14px]"
              />
            </FieldBox>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !grnId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving…" : "Save inspection"}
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
