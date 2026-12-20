"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Warehouse { id: string; code: string; name: string; address: string | null; state_code: string | null; is_default: boolean }
interface Location { id: string; code: string; name: string | null; bucket: string; warehouse_name: string | null; frozen_by_count_id: string | null; total_qty: string }

export default function LocationsPage() {
  const toast = useToast();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [whCode, setWhCode] = useState("");
  const [whName, setWhName] = useState("");
  const [whState, setWhState] = useState("MH");
  const [binWhId, setBinWhId] = useState("");
  const [binCode, setBinCode] = useState("");
  const [binName, setBinName] = useState("");
  const [binBucket, setBinBucket] = useState<"sellable" | "hold">("sellable");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/masters/locations");
    const j = (await r.json()) as { warehouses?: Warehouse[]; locations?: Location[] };
    setWarehouses(j.warehouses ?? []);
    setLocations(j.locations ?? []);
    if (j.warehouses?.[0] && !binWhId) setBinWhId(j.warehouses[0].id);
  }, [binWhId]);

  useScheduledLoad(load);

  async function createWh(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "warehouse", code: whCode, name: whName, stateCode: whState }),
    });
    if (!res.ok) { toast.error("Could not save warehouse"); return; }
    toast.success("Warehouse created", "Sellable & inspection hold locations provisioned.");
    setWhCode("");
    setWhName("");
    void load();
  }

  async function createBin(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bin", warehouseId: binWhId, code: binCode, name: binName, bucket: binBucket }),
    });
    if (!res.ok) { toast.error("Could not save bin location"); return; }
    toast.success("Bin location added");
    setBinCode("");
    setBinName("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M07" title="Warehouses & bins" subtitle="Sellable, inspection hold, transit, vendor, employee, and job custody remain distinct." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={createWh} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3">
          <h2 className="text-[15px] font-medium">Add warehouse</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input required value={whCode} onChange={(e) => setWhCode(e.target.value.toUpperCase())} placeholder="WH2" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
            <input required value={whName} onChange={(e) => setWhName(e.target.value)} placeholder="Plant B Store" className="h-10 sm:col-span-2 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          </div>
          <div className="flex items-center gap-3">
            <input maxLength={2} value={whState} onChange={(e) => setWhState(e.target.value.toUpperCase())} placeholder="MH" className="h-9 w-20 rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
            <button type="submit" className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save warehouse</button>
          </div>
        </form>

        <form onSubmit={createBin} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3">
          <h2 className="text-[15px] font-medium">Add rack / bin location</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={binWhId} onChange={(e) => setBinWhId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </select>
            <select value={binBucket} onChange={(e) => setBinBucket(e.target.value as "sellable" | "hold")} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              <option value="sellable">Sellable</option>
              <option value="hold">Inspection Hold</option>
            </select>
            <input required value={binCode} onChange={(e) => setBinCode(e.target.value.toUpperCase())} placeholder="MAIN-R1-B2" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
            <input required value={binName} onChange={(e) => setBinName(e.target.value)} placeholder="Rack 1 Bin 2" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          </div>
          <button type="submit" className="h-9 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save location</button>
        </form>
      </div>

      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Warehouse</th><th className="px-4 py-2.5">Bucket</th><th className="px-4 py-2.5 text-right">Qty</th><th className="px-4 py-2.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {locations.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 font-mono text-[12px]">{l.code}</td>
                <td className="px-4 py-2.5 font-medium">{l.name ?? l.code}</td>
                <td className="px-4 py-2.5">{l.warehouse_name ?? "System"}</td>
                <td className="px-4 py-2.5"><StatusPill tone={l.bucket === "sellable" ? "success" : l.bucket === "hold" ? "warning" : "neutral"}>{l.bucket}</StatusPill></td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatQtyDisplay(l.total_qty)}</td>
                <td className="px-4 py-2.5">{l.frozen_by_count_id ? <StatusPill tone="danger">Frozen</StatusPill> : <StatusPill tone="success">Active</StatusPill>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
