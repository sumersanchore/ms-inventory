"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, EmptyState, StatusPill } from "@/components/primitives";
import { SectionTabBar, SALES_FULFILLMENT_TABS } from "@/components/ui/section-tab-bar";

interface Supply { id: string; supplier_name: string; qty: string; state: string; delivery_proof_ref: string | null }

export default function BackordersPage() {
  const [rows, setRows] = useState<Supply[]>([]);
  useEffect(() => {
    fetch("/api/v1/sales").then((r) => r.json()).then((j: { externalSupplies?: Supply[] }) => setRows(j.externalSupplies ?? [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="S03"
        title="Backorders & direct supply"
        subtitle="Track drop-shipped / external supply commitments with zero warehouse stock legs."
        offlineMode="Online"
        actions={<Link href="/app/p01-order" className="inline-flex h-9 items-center rounded-[5px] bg-[#0F4C81] px-4 text-[13px] font-medium text-white">Create linked PO</Link>}
      />
      <SectionTabBar tabs={SALES_FULFILLMENT_TABS} ariaLabel="Sales order fulfillment" />
      {rows.length === 0 ? (
        <EmptyState title="No external direct-supply records yet" description="Shortages from confirmed sales orders and direct vendor-to-customer deliveries appear here." />
      ) : (
        <div className="ds-table-wrap">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Supplier</th><th className="px-5 py-3.5 text-right">Qty</th><th className="px-5 py-3.5">Proof Ref</th><th className="px-5 py-3.5">State</th></tr></thead>
            <tbody className="divide-y divide-[#E2E2DD]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAFAF8] transition-colors"><td className="px-5 py-3.5">{r.supplier_name}</td><td className="px-5 py-3.5 text-right tabular-nums">{r.qty}</td><td className="px-5 py-3.5">{r.delivery_proof_ref ?? "—"}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{r.state}</StatusPill></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
