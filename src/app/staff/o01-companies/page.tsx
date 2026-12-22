"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Co {
  company_id: string;
  legal_name: string;
  timezone: string;
  currency: string;
  write_enabled: boolean;
  access_epoch: string;
  sub_state: string;
}

export default function StaffCompaniesPage() {
  const [rows, setRows] = useState<Co[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff")
      .then(async (r) => {
        if (r.status === 401 || r.status === 503) {
          setUnauth(true);
          return;
        }
        const j = (await r.json()) as { companies?: Co[] };
        setRows(j.companies ?? []);
      })
      .catch(() => setUnauth(true));
  }, []);

  if (unauth) {
    return (
      <div className="rounded-[18px] border border-[#FECACA] bg-[#FEF2F2] p-6 text-[14px]">
        <p className="font-bold text-[#B71C1C]">Super Admin MFA session required</p>
        <Link
          href="/staff"
          className="mt-2 inline-block font-semibold text-[#0057A8] underline"
        >
          Sign in to Super Admin Console
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="O01"
        title="Overview & companies"
        subtitle="Metadata-only control-plane projection. Business ledger rows are never exposed here."
        offlineMode="Online"
      />
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr>
              <th className="px-5 py-3.5">Company</th>
              <th className="px-5 py-3.5">Region</th>
              <th className="px-5 py-3.5">Plan</th>
              <th className="px-5 py-3.5">Epoch</th>
              <th className="px-5 py-3.5">Writes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">
                  No tenant companies onboarded yet.
                </td>
              </tr>
            ) : (
              rows.map((c) => (
                <tr key={c.company_id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 font-semibold text-[#0F172A]">{c.legal_name}</td>
                  <td className="px-5 py-3.5 font-medium">
                    {c.timezone} · {c.currency}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone="primary">{c.sub_state}</StatusPill>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[13px]">v{c.access_epoch}</td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone={c.write_enabled ? "success" : "danger"}>
                      {c.write_enabled ? "Enabled" : "Paused"}
                    </StatusPill>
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
