"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Evt {
  legal_name: string;
  provider: string;
  event_id: string;
  status: string;
  received_at: string;
}

export default function StaffBillingPage() {
  const [rows, setRows] = useState<Evt[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff")
      .then(async (r) => {
        if (r.status === 401 || r.status === 503) {
          setUnauth(true);
          return;
        }
        const j = (await r.json()) as { events?: Evt[] };
        setRows(j.events ?? []);
      })
      .catch(() => setUnauth(true));
  }, []);

  if (unauth) {
    return (
      <div className="rounded-[18px] border border-[#FECACA] bg-[#FEF2F2] p-6 text-[14px]">
        <p className="font-bold text-[#B71C1C]">Super Admin MFA session required</p>
        <Link href="/staff" className="mt-2 inline-block font-semibold text-[#0057A8] underline">
          Sign in with Super Admin MFA first
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="O02"
        title="Subscription operations"
        subtitle="Deduplicated payment webhook events and billing reconciliation."
        offlineMode="Online"
      />
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr>
              <th className="px-5 py-3.5">Company</th>
              <th className="px-5 py-3.5">Provider</th>
              <th className="px-5 py-3.5">Event ID</th>
              <th className="px-5 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">
                  No webhook events recorded yet.
                </td>
              </tr>
            ) : (
              rows.map((e) => (
                <tr key={e.event_id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 font-semibold text-[#0F172A]">{e.legal_name}</td>
                  <td className="px-5 py-3.5 font-medium">{e.provider}</td>
                  <td className="px-5 py-3.5 font-mono text-[13px]">{e.event_id}</td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone="primary">{e.status}</StatusPill>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
