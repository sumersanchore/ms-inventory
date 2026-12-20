"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Device { id: string; label: string; epoch: string; enrolled_at: string; lease_expires_at: string | null; revoked_at: string | null }

export default function SecurityPage() {
  const toast = useToast();
  const [devices, setDevices] = useState<Device[]>([]);
  const [label, setLabel] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/devices");
    const j = (await r.json()) as { devices?: Device[] };
    setDevices(j.devices ?? []);
  }, []);

  useScheduledLoad(load);

  async function enroll(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/devices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label, consent: true }) });
    if (!res.ok) { toast.error("Enrollment failed"); return; }
    toast.success("Device enrolled with 30-day offline lease");
    setLabel("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="C06" title="Account security & devices" subtitle="Manage enrolled offline devices and single-owner access epoch controls." offlineMode="Online" />
      <form onSubmit={enroll} className="flex flex-wrap gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5">
        <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Warehouse Tablet #1" className="h-10 flex-1 min-w-[200px] rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Enroll device</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Device</th><th className="px-4 py-2.5">Epoch</th><th className="px-4 py-2.5">Lease Expires</th><th className="px-4 py-2.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {devices.map((d) => (
              <tr key={d.id}><td className="px-4 py-2.5 font-medium">{d.label}</td><td className="px-4 py-2.5">v{d.epoch}</td><td className="px-4 py-2.5">{d.lease_expires_at ? new Date(d.lease_expires_at).toLocaleDateString() : "—"}</td><td className="px-4 py-2.5"><StatusPill tone={d.revoked_at ? "danger" : "success"}>{d.revoked_at ? "Revoked" : "Active"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
