"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, EmptyState, StatusPill } from "@/components/primitives";

interface Supply { id: string; supplier_name: string; qty: string; state: string; delivery_proof_ref: string | null }

export default function BackordersPage() {
  const [rows, setRows] = useState<Supply[]>([]);
  useEffect(() => {
    fetch("/api/v1/sales").then((r) => r.json()).then((j: { externalSupplies?: Supply[] }) => setRows(j.externalSupplies ?? [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="S03"
        title="Backorders & direct supply"
        subtitle="Track drop-shipped / external supply commitments with zero warehouse stock legs."
        offlineMode="Online"
        actions={<Link href="/app/p01-order" className="inline-flex h-9 items-center rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Create linked PO</Link>}
      />
      {rows.length === 0 ? (
        <EmptyState title="No external direct-supply records yet" description="Shortages from confirmed sales orders (S02) and direct vendor-to-customer deliveries appear here." />
      ) : (
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Supplier</th><th className="px-4 py-2.5 text-right">Qty</th><th className="px-4 py-2.5">Proof Ref</th><th className="px-4 py-2.5">State</th></tr></thead>
            <tbody className="divide-y divide-[#E1E7EF]">
              {rows.map((r) => (
                <tr key={r.id}><td className="px-4 py-2.5">{r.supplier_name}</td><td className="px-4 py-2.5 text-right tabular-nums">{r.qty}</td><td className="px-4 py-2.5">{r.delivery_proof_ref ?? "—"}</td><td className="px-4 py-2.5"><StatusPill tone="primary">{r.state}</StatusPill></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
