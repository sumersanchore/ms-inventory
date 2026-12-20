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
    <div className="space-y-5">
      <PageHeader screenId="I07" title="Physical stock count" subtitle="Freeze sellable locations, enter blind counts, and post approved variances on close." offlineMode="Mixed" />
      <div className="flex flex-wrap items-center gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-4">
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} /> Blind count</label>
        <button type="button" onClick={() => void start()} disabled={!warehouseId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Start count</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4 space-y-2">
          <h2 className="text-[14px] font-medium">Count sessions</h2>
          {sessions.length === 0 ? <p className="text-[13px] text-[#526579]">No count sessions yet.</p> : sessions.map((s) => (
            <button key={s.id} type="button" onClick={() => setSelectedId(s.id)} className={`w-full rounded-[6px] border p-3 text-left ${selectedId === s.id ? "border-[#0859B6] bg-[#EBF3FC]" : "border-[#E1E7EF]"}`}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] font-medium">{s.number}</span>
                <StatusPill tone={s.state === "closed" ? "success" : "warning"}>{s.state}</StatusPill>
              </div>
              <p className="mt-1 text-[12px] text-[#526579]">{s.warehouse_name}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
          <div className="flex items-center justify-between border-b border-[#E1E7EF] px-4 py-3">
            <h2 className="text-[14px] font-medium">{activeSession ? `${activeSession.number} observations` : "Select a session"}</h2>
            {activeSession && activeSession.state !== "closed" && (
              <button type="button" onClick={() => void close(activeSession.id)} className="h-8 rounded-[6px] bg-[#11664D] px-3 text-[12px] font-medium text-white">Close & adjust</button>
            )}
          </div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
              <tr><th className="px-4 py-2">Item / Bin</th><th className="px-4 py-2 text-right">Expected</th><th className="px-4 py-2 text-right">Observed</th><th className="px-4 py-2 text-right">Variance</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E1E7EF]">
              {activeLines.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No stock lines captured in this count.</td></tr> : activeLines.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2"><p className="font-medium">{l.item_name}</p><p className="font-mono text-[11px] text-[#526579]">{l.location_code}</p></td>
                  <td className="px-4 py-2 text-right tabular-nums">{activeSession?.blind && activeSession.state !== "closed" ? "Hidden" : formatQtyDisplay(l.expected_qty)}</td>
                  <td className="px-4 py-2 text-right">
                    {activeSession?.state === "closed" ? (
                      formatQtyDisplay(l.observed_qty)
                    ) : (
                      <div className="inline-flex gap-1">
                        <input type="number" step="0.01" defaultValue={l.observed_qty ?? ""} onChange={(e) => setObsMap((m) => ({ ...m, [l.id]: e.target.value }))} className="h-8 w-20 rounded border border-[#E1E7EF] px-2 text-right tabular-nums" />
                        <button type="button" onClick={() => void observe(l.id)} className="h-8 rounded bg-[#0859B6] px-2 text-[11px] text-white">Save</button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{l.variance_qty !== null ? formatQtyDisplay(l.variance_qty) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
