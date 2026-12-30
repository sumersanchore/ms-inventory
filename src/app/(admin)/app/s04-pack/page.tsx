"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, EmptyState, StatusPill } from "@/components/primitives";
import { SectionTabBar, SALES_FULFILLMENT_TABS } from "@/components/ui/section-tab-bar";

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
        subtitle="Seal allocated cartons or crates with carrier and vehicle details before dispatch."
        offlineMode="Queue"
        actions={<Link href="/app/s05-dispatch" className="inline-flex h-9 items-center rounded-[5px] bg-[#0F4C81] px-4 text-[13px] font-medium text-white">Open Dispatch</Link>}
      />
      <SectionTabBar tabs={SALES_FULFILLMENT_TABS} ariaLabel="Sales order fulfillment" />
      {rows.length === 0 ? (
        <EmptyState title="No sealed packages yet" description="Confirmed sales orders are picked and packed here before dispatch." />
      ) : (
        <div className="ds-table-wrap">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Carrier</th><th className="px-5 py-3.5">Tracking</th><th className="px-5 py-3.5">Vehicle</th><th className="px-5 py-3.5">State</th></tr></thead>
            <tbody className="divide-y divide-[#E2E2DD]">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-[#FAFAF8] transition-colors"><td className="px-5 py-3.5">{s.carrier ?? "—"}</td><td className="px-5 py-3.5 font-mono text-[12px]">{s.tracking_no ?? "—"}</td><td className="px-5 py-3.5">{s.vehicle_no ?? "—"}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{s.state}</StatusPill></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
