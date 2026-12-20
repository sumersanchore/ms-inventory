"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, EmptyState, StatusPill } from "@/components/primitives";

interface Shipment { id: string; carrier: string | null; tracking_no: string | null; vehicle_no: string | null; state: string }

export default function PickPackPage() {
  const [rows, setRows] = useState<Shipment[]>([]);
  useEffect(() => {
    fetch("/api/v1/sales").then((r) => r.json()).then((j: { shipments?: Shipment[] }) => setRows(j.shipments ?? [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="S04"
        title="Pick & pack"
        subtitle="Seal allocated cartons/crates with carrier and vehicle references before dispatch (S05)."
        offlineMode="Queue"
        actions={<Link href="/app/s05-dispatch" className="inline-flex h-9 items-center rounded-[12px] bg-[#0057A8] px-4 text-[13px] font-medium text-white">Open Dispatch (S05)</Link>}
      />
      {rows.length === 0 ? (
        <EmptyState title="No sealed packages yet" description="Allocated sales orders (S02) are picked and sealed here before challan dispatch." />
      ) : (
        <div className="ds-table-wrap">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Carrier</th><th className="px-5 py-3.5">Tracking</th><th className="px-5 py-3.5">Vehicle</th><th className="px-5 py-3.5">State</th></tr></thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5">{s.carrier ?? "—"}</td><td className="px-5 py-3.5 font-mono text-[12px]">{s.tracking_no ?? "—"}</td><td className="px-5 py-3.5">{s.vehicle_no ?? "—"}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{s.state}</StatusPill></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
