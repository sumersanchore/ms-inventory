"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Ticket { ticket_id: string; legal_name: string; subject: string; priority: string; state: string; has_active_grant: boolean }

export default function StaffSupportPage() {
  const [rows, setRows] = useState<Ticket[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff").then(async (r) => {
      if (r.status === 401) { setUnauth(true); return; }
      const j = (await r.json()) as { tickets?: Ticket[] };
      setRows(j.tickets ?? []);
    }).catch(() => setUnauth(true));
  }, []);

  if (unauth) return <Link href="/staff" className="text-[#0859B6] underline text-[13px]">Sign in with Staff MFA first →</Link>;

  return (
    <div className="space-y-5">
      <PageHeader screenId="O04" title="Support desk" subtitle="Live diagnostic access requires an active, revocable owner consent grant (C09)." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Company</th><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Priority</th><th className="px-4 py-2.5">Grant</th><th className="px-4 py-2.5">State</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No tickets open.</td></tr> : rows.map((t) => (
              <tr key={t.ticket_id}><td className="px-4 py-2.5">{t.legal_name}</td><td className="px-4 py-2.5 font-medium">{t.subject}</td><td className="px-4 py-2.5">{t.priority}</td><td className="px-4 py-2.5"><StatusPill tone={t.has_active_grant ? "success" : "neutral"}>{t.has_active_grant ? "Consent active" : "No consent"}</StatusPill></td><td className="px-4 py-2.5"><StatusPill tone="primary">{t.state}</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
