"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Co { company_id: string; legal_name: string; timezone: string; currency: string; write_enabled: boolean; access_epoch: string; sub_state: string }

export default function StaffCompaniesPage() {
  const [rows, setRows] = useState<Co[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff").then(async (r) => {
      if (r.status === 401) { setUnauth(true); return; }
      const j = (await r.json()) as { companies?: Co[] };
      setRows(j.companies ?? []);
    }).catch(() => setUnauth(true));
  }, []);

  if (unauth) {
    return (
      <div className="rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] p-6 text-[13px]">
        <p className="font-semibold text-[#A12222]">Isolated Staff MFA session required</p>
        <Link href="/staff" className="mt-2 inline-block font-medium text-[#0859B6] underline">Sign in to Staff Console</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="O01" title="Overview & companies" subtitle="Metadata-only control-plane projection. Business ledger rows are never exposed here." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Company</th><th className="px-4 py-2.5">Region</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Epoch</th><th className="px-4 py-2.5">Writes</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No tenant companies onboarded yet.</td></tr> : rows.map((c) => (
              <tr key={c.company_id}><td className="px-4 py-2.5 font-medium">{c.legal_name}</td><td className="px-4 py-2.5">{c.timezone} · {c.currency}</td><td className="px-4 py-2.5"><StatusPill tone="primary">{c.sub_state}</StatusPill></td><td className="px-4 py-2.5">v{c.access_epoch}</td><td className="px-4 py-2.5"><StatusPill tone={c.write_enabled ? "success" : "danger"}>{c.write_enabled ? "Enabled" : "Paused"}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
