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
    <div className="space-y-6">
      <PageHeader screenId="C06" title="Account security & devices" subtitle="Manage enrolled offline devices and single-owner access epoch controls." offlineMode="Online" />
      <form onSubmit={enroll} className="flex flex-wrap gap-3 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6">
        <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Warehouse Tablet #1" className="min-h-[44px] flex-1 min-w-[200px] rounded-[5px] border border-[#E2E2DD] px-3.5 text-[14px] font-medium" />
        <button type="submit" className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Enroll device</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Device</th><th className="px-5 py-3.5">Epoch</th><th className="px-5 py-3.5">Lease Expires</th><th className="px-5 py-3.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {devices.map((d) => (
              <tr key={d.id} className="hover:bg-[#FAFAF8] transition-colors"><td className="px-5 py-3.5 font-medium">{d.label}</td><td className="px-5 py-3.5">v{d.epoch}</td><td className="px-5 py-3.5">{d.lease_expires_at ? new Date(d.lease_expires_at).toLocaleDateString() : "—"}</td><td className="px-5 py-3.5"><StatusPill tone={d.revoked_at ? "danger" : "success"}>{d.revoked_at ? "Revoked" : "Active"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
