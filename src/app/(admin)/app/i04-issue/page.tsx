"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/primitives";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku?: string; name?: string; code?: string; bucket?: string }

export default function InternalIssuePage() {
  const toast = useToast();
  const { online } = useOfflineSyncState();
  const [mode, setMode] = useState<"consume" | "custody" | "return_custody">("consume");
  const [items, setItems] = useState<Opt[]>([]);
  const [locations, setLocations] = useState<Opt[]>([]);
  const [employees, setEmployees] = useState<Opt[]>([]);
  const [itemId, setItemId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [qty, setQty] = useState("3");
  const [reason, setReason] = useState("Workshop consumption");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/v1/meta/bootstrap").then((r) => r.json()).then((d: { items?: Opt[]; locations?: Opt[]; employees?: Opt[] }) => {
      setItems(d.items ?? []);
      const s = (d.locations ?? []).filter((l) => l.bucket === "sellable");
      setLocations(s);
      setEmployees(d.employees ?? []);
      if (d.items?.[0]) setItemId(d.items[0].id);
      if (s[0]) setLocationId(s[0].id);
      if (d.employees?.[0]) setEmployeeId(d.employees[0].id);
    }).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cmdId = crypto.randomUUID();
    const payload =
      mode === "return_custody"
        ? { kind: "return_custody", commandId: cmdId, itemId, employeeId, toLocationId: locationId, qty, reason }
        : { kind: "issue", commandId: cmdId, mode, itemId, locationId, ...(mode === "custody" ? { employeeId } : {}), qty, reason };

    if (!online) {
      toast.warning("Reconnect to post this movement.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/stock/movements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = (await res.json()) as { ok?: boolean; number?: string; onHand?: string; message?: string };
      if (!res.ok || !j.ok) { toast.error("Movement rejected", j.message); return; }
      toast.success("Movement confirmed", `${j.number}${j.onHand ? ` · On hand ${j.onHand}` : ""}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader screenId="I04" title="Internal issue & return" subtitle="Distinguish permanent consumption from returnable employee custody." offlineMode="Queue" />
      <div className="grid grid-cols-3 gap-2">
        {[
          { k: "consume", label: "Consume" },
          { k: "custody", label: "Issue to Employee" },
          { k: "return_custody", label: "Return from Employee" },
        ].map((m) => (
          <button key={m.k} type="button" onClick={() => setMode(m.k as typeof mode)} className={`h-10 rounded-[6px] border text-[13px] font-medium ${mode === m.k ? "border-[#0859B6] bg-[#EBF3FC] text-[#0859B6]" : "border-[#E1E7EF] bg-white"}`}>
            {m.label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[13px] font-medium">Item *</label>
            <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-medium">{mode === "return_custody" ? "Return to location *" : "From location *"}</label>
            <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name ?? l.code}</option>)}
            </select>
          </div>
          {mode !== "consume" && (
            <div>
              <label className="block text-[13px] font-medium">Employee *</label>
              <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.code})</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[13px] font-medium">Quantity *</label>
            <input required type="number" step="0.000001" min="0.000001" value={qty} onChange={(e) => setQty(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[13px] font-medium">Reason *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={busy || !itemId} className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">
            {busy ? "Posting..." : "Review & post movement"}
          </button>
        </div>
      </form>
    </div>
  );
}
