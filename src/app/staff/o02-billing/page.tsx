"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Evt { legal_name: string; provider: string; event_id: string; status: string; received_at: string }

export default function StaffBillingPage() {
  const [rows, setRows] = useState<Evt[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff").then(async (r) => {
      if (r.status === 401) { setUnauth(true); return; }
      const j = (await r.json()) as { events?: Evt[] };
      setRows(j.events ?? []);
    }).catch(() => setUnauth(true));
  }, []);

  if (unauth) return <Link href="/staff" className="text-[#0859B6] underline text-[13px]">Sign in with Staff MFA first →</Link>;

  return (
    <div className="space-y-5">
      <PageHeader screenId="O02" title="Subscription operations" subtitle="Deduplicated payment webhook events and billing reconciliation." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Company</th><th className="px-4 py-2.5">Provider</th><th className="px-4 py-2.5">Event ID</th><th className="px-4 py-2.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rows.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No webhook events recorded yet.</td></tr> : rows.map((e) => (
              <tr key={e.event_id}><td className="px-4 py-2.5">{e.legal_name}</td><td className="px-4 py-2.5">{e.provider}</td><td className="px-4 py-2.5 font-mono text-[12px]">{e.event_id}</td><td className="px-4 py-2.5"><StatusPill tone="primary">{e.status}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
