"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Job {
  job_id: string;
  kind: string;
  attempts: number;
  due_at: string;
  done_at: string | null;
  last_error_code: string | null;
}

interface Audit {
  id: string;
  action: string;
  target_ref: string | null;
  at_time: string;
}

export default function StaffOpsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff")
      .then(async (r) => {
        if (r.status === 401 || r.status === 503) {
          setUnauth(true);
          return;
        }
        const j = (await r.json()) as { jobs?: Job[]; audits?: Audit[] };
        setJobs(j.jobs ?? []);
        setAudits(j.audits ?? []);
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
        screenId="O05"
        title="Health & audit"
        subtitle="Monitor background PostgreSQL job leases and Super Admin audit events."
        offlineMode="Online"
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="ds-table-wrap">
          <div className="border-b border-[#E2E8F0] px-5 py-4 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
            Background jobs
          </div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Kind</th>
                <th className="px-5 py-3">Attempts</th>
                <th className="px-5 py-3">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-10 text-center font-medium text-[#64748B]">
                    No queued jobs.
                  </td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.job_id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 font-mono text-[13px] font-semibold">{j.kind}</td>
                    <td className="px-5 py-3 tabular-nums">{j.attempts}</td>
                    <td className="px-5 py-3">
                      <StatusPill
                        tone={j.done_at ? "success" : j.last_error_code ? "danger" : "warning"}
                      >
                        {j.done_at ? "Done" : j.last_error_code ?? "Queued"}
                      </StatusPill>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="ds-table-wrap">
          <div className="border-b border-[#E2E8F0] px-5 py-4 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
            Super Admin audit log
          </div>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Target</th>
                <th className="px-5 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {audits.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-10 text-center font-medium text-[#64748B]">
                    No Super Admin events yet.
                  </td>
                </tr>
              ) : (
                audits.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 font-mono text-[13px] font-semibold">{a.action}</td>
                    <td className="px-5 py-3">{a.target_ref ?? "—"}</td>
                    <td className="px-5 py-3 text-[13px] text-[#64748B]">
                      {new Date(a.at_time).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
