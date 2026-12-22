"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Ticket {
  ticket_id: string;
  legal_name: string;
  subject: string;
  priority: string;
  state: string;
  has_active_grant: boolean;
}

export default function StaffSupportPage() {
  const [rows, setRows] = useState<Ticket[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff")
      .then(async (r) => {
        if (r.status === 401 || r.status === 503) {
          setUnauth(true);
          return;
        }
        const j = (await r.json()) as { tickets?: Ticket[] };
        setRows(j.tickets ?? []);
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
        screenId="O04"
        title="Support desk"
        subtitle="Live diagnostic access requires an active, revocable owner consent grant (C09)."
        offlineMode="Online"
      />
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr>
              <th className="px-5 py-3.5">Company</th>
              <th className="px-5 py-3.5">Subject</th>
              <th className="px-5 py-3.5">Priority</th>
              <th className="px-5 py-3.5">Grant</th>
              <th className="px-5 py-3.5">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">
                  No tickets open.
                </td>
              </tr>
            ) : (
              rows.map((t) => (
                <tr key={t.ticket_id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 font-medium">{t.legal_name}</td>
                  <td className="px-5 py-3.5 font-semibold text-[#0F172A]">{t.subject}</td>
                  <td className="px-5 py-3.5 font-medium">{t.priority}</td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone={t.has_active_grant ? "success" : "neutral"}>
                      {t.has_active_grant ? "Consent active" : "No consent"}
                    </StatusPill>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone="primary">{t.state}</StatusPill>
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
