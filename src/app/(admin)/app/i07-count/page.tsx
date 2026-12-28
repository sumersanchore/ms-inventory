"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Session { id: string; number: string; state: string; blind: boolean; warehouse_name: string; started_at: string }
interface Line { id: string; count_id: string; sku: string; item_name: string; location_code: string; expected_qty: string; observed_qty: string | null; variance_qty: string | null }
interface Opt { id: string; name: string }

export default function PhysicalCountPage() {
  const toast = useToast();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [blind, setBlind] = useState(true);
  const [obsMap, setObsMap] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [cr, br] = await Promise.all([fetch("/api/v1/counts"), fetch("/api/v1/meta/bootstrap")]);
    const cj = (await cr.json()) as { sessions?: Session[]; lines?: Line[] };
    const bj = (await br.json()) as { warehouses?: Opt[] };
    setSessions(cj.sessions ?? []);
    setLines(cj.lines ?? []);
    setWarehouses(bj.warehouses ?? []);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (cj.sessions?.[0] && !selectedId) setSelectedId(cj.sessions[0].id);
  }, [warehouseId, selectedId]);

  useScheduledLoad(load);

  async function start() {
    const res = await fetch("/api/v1/counts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start", warehouseId, blind }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; countId?: string };
    if (!res.ok || !j.ok) { toast.error("Failed to start count"); return; }
    toast.success("Count started — locations frozen", j.number);
    setSelectedId(j.countId ?? "");
    void load();
  }

  async function observe(lineId: string) {
    const v = obsMap[lineId];
    if (v === undefined || v === "") return;
    const res = await fetch("/api/v1/counts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "observe", countLineId: lineId, observedQty: v }) });
    if (!res.ok) { toast.error("Failed to record observation"); return; }
    toast.success("Observation saved");
    void load();
  }

  async function close(countId: string) {
    const res = await fetch("/api/v1/counts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "close", countId, postAdjustments: true }) });
    const j = (await res.json()) as { ok?: boolean; adjusted?: number };
    if (!res.ok || !j.ok) { toast.error("Failed to close count"); return; }
    toast.success("Count closed & unfrozen", `${j.adjusted ?? 0} variance line(s) adjusted.`);
    void load();
  }

  const activeSession = sessions.find((s) => s.id === selectedId);
  const activeLines = lines.filter((l) => l.count_id === selectedId);

  return (
    <div className="space-y-6">
      <PageHeader screenId="I07" title="Physical stock count" subtitle="Freeze sellable locations, enter blind counts, and post approved variances on close." offlineMode="Mixed" />
      <div className="flex flex-wrap items-center gap-3 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <label className="flex min-h-[44px] items-center gap-2.5 text-[14px] font-medium text-[#22252A] cursor-pointer"><input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} /> Blind count</label>
        <button type="button" onClick={() => void start()} disabled={!warehouseId} className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Start count</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 space-y-2">
          <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#141517]">Count sessions</h2>
          {sessions.length === 0 ? <p className="text-[13px] text-[#5A5F66]">No count sessions yet.</p> : sessions.map((s) => (
            <button key={s.id} type="button" onClick={() => setSelectedId(s.id)} className={`w-full rounded-[5px] border p-3 text-left ${selectedId === s.id ? "border-[#0F4C81] bg-[#EEF3F8]" : "border-[#E2E2DD] bg-[#FFFFFF] hover:border-[#C9C9C2]"}`}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] font-medium">{s.number}</span>
                <StatusPill tone={s.state === "closed" ? "success" : "warning"}>{s.state}</StatusPill>
              </div>
              <p className="mt-1 text-[12px] text-[#5A5F66]">{s.warehouse_name}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 ds-table-wrap">
          <div className="flex items-center justify-between border-b border-[#E2E2DD] px-4 py-3">
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#141517]">{activeSession ? `${activeSession.number} observations` : "Select a session"}</h2>
            {activeSession && activeSession.state !== "closed" && (
              <button type="button" onClick={() => void close(activeSession.id)} className="min-h-[40px] rounded-[5px] bg-[#0F4C81] px-4 text-[13px] font-semibold text-white hover:opacity-95 cursor-pointer">Close & adjust</button>
            )}
          </div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
              <tr><th className="px-5 py-3">Item / Bin</th><th className="px-5 py-3 text-right">Expected</th><th className="px-5 py-3 text-right">Observed</th><th className="px-5 py-3 text-right">Variance</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2DD]">
              {activeLines.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No stock lines captured in this count.</td></tr> : activeLines.map((l) => (
                <tr key={l.id} className="hover:bg-[#FAFAF8] transition-colors">
                  <td className="px-5 py-3"><p className="font-medium">{l.item_name}</p><p className="font-mono text-[11px] text-[#5A5F66]">{l.location_code}</p></td>
                  <td className="px-5 py-3 text-right tabular-nums">{activeSession?.blind && activeSession.state !== "closed" ? "Hidden" : formatQtyDisplay(l.expected_qty)}</td>
                  <td className="px-5 py-3 text-right">
                    {activeSession?.state === "closed" ? (
                      formatQtyDisplay(l.observed_qty)
                    ) : (
                      <div className="inline-flex gap-1">
                        <input type="number" step="0.01" defaultValue={l.observed_qty ?? ""} onChange={(e) => setObsMap((m) => ({ ...m, [l.id]: e.target.value }))} className="min-h-[44px] w-24 rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-2.5 text-right text-[14px] font-medium tabular-nums focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12" />
                        <button type="button" onClick={() => void observe(l.id)} className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-3 text-[13px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer">Save</button>
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{l.variance_qty !== null ? formatQtyDisplay(l.variance_qty) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
