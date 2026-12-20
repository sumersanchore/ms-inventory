"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Unit { id: string; symbol: string; places: number }
interface Conv { item_id: string; sku: string; item_name: string; unit_id: string; unit_symbol: string; base_unit_symbol: string; measured: boolean; factor: string | null }
interface Item { id: string; sku: string; name: string }

export default function UnitsPage() {
  const toast = useToast();
  const [units, setUnits] = useState<Unit[]>([]);
  const [convs, setConvs] = useState<Conv[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [symbol, setSymbol] = useState("");
  const [places, setPlaces] = useState("0");
  const [itemId, setItemId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [measured, setMeasured] = useState(false);
  const [factor, setFactor] = useState("14.8");

  const load = useCallback(async () => {
    const [ur, br] = await Promise.all([fetch("/api/v1/masters/units"), fetch("/api/v1/meta/bootstrap")]);
    const uj = (await ur.json()) as { units?: Unit[]; conversions?: Conv[] };
    const bj = (await br.json()) as { items?: Item[] };
    setUnits(uj.units ?? []);
    setConvs(uj.conversions ?? []);
    setItems(bj.items ?? []);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
    if (uj.units?.[0] && !unitId) setUnitId(uj.units[0].id);
  }, [itemId, unitId]);

  useScheduledLoad(load);

  async function saveUnit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "unit", symbol, places: Number(places) }),
    });
    if (!res.ok) { toast.error("Unit already exists or invalid"); return; }
    toast.success("Unit saved");
    setSymbol("");
    void load();
  }

  async function saveConv(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "conversion", itemId, unitId, measured, factor: measured ? undefined : factor }),
    });
    if (!res.ok) { toast.error("Invalid conversion factor"); return; }
    toast.success("Conversion saved");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M06" title="Units & conversions" subtitle="Support fixed conversions (e.g. 1 box = 12 pcs) and actual measured-weight units (e.g. rods weighed in kg)." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={saveUnit} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3">
          <h2 className="text-[15px] font-medium">Add unit</h2>
          <div className="grid grid-cols-3 gap-3">
            <input required value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="rod, coil, bundle" className="col-span-2 h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
            <input type="number" min={0} max={6} value={places} onChange={(e) => setPlaces(e.target.value)} placeholder="dp" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          </div>
          <button type="submit" className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save unit</button>
          <div className="flex flex-wrap gap-2 pt-2">
            {units.map((u) => <StatusPill key={u.id} tone="neutral">{u.symbol} ({u.places} dp)</StatusPill>)}
          </div>
        </form>

        <form onSubmit={saveConv} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3">
          <h2 className="text-[15px] font-medium">Item unit conversion</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
            <select value={unitId} onChange={(e) => setUnitId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {units.map((u) => <option key={u.id} value={u.id}>{u.symbol}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={measured} onChange={(e) => setMeasured(e.target.checked)} />
              Measured actual weight on entry
            </label>
            {!measured && (
              <input type="number" step="0.000001" value={factor} onChange={(e) => setFactor(e.target.value)} placeholder="Factor to base unit" className="h-9 w-40 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
            )}
          </div>
          <button type="submit" disabled={!itemId || !unitId} className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save conversion</button>
        </form>
      </div>

      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Item</th><th className="px-4 py-2.5">Alt Unit</th><th className="px-4 py-2.5">Mode</th><th className="px-4 py-2.5 text-right">Factor to Base</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {convs.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No alternate unit conversions saved yet.</td></tr> : convs.map((c) => (
              <tr key={`${c.item_id}-${c.unit_id}`}>
                <td className="px-4 py-2.5 font-medium">{c.item_name}</td>
                <td className="px-4 py-2.5">{c.unit_symbol} → {c.base_unit_symbol}</td>
                <td className="px-4 py-2.5"><StatusPill tone={c.measured ? "warning" : "primary"}>{c.measured ? "Measured" : "Fixed"}</StatusPill></td>
                <td className="px-4 py-2.5 text-right tabular-nums">{c.measured ? "Actual weight" : c.factor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
