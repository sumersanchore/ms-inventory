"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Job { job_id: string; kind: string; attempts: number; due_at: string; done_at: string | null; last_error_code: string | null }
interface Audit { id: string; action: string; target_ref: string | null; at_time: string }

export default function StaffOpsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff").then(async (r) => {
      if (r.status === 401) { setUnauth(true); return; }
      const j = (await r.json()) as { jobs?: Job[]; audits?: Audit[] };
      setJobs(j.jobs ?? []);
      setAudits(j.audits ?? []);
    }).catch(() => setUnauth(true));
  }, []);

  if (unauth) return <Link href="/staff" className="text-[#0859B6] underline text-[13px]">Sign in with Staff MFA first →</Link>;

  return (
    <div className="space-y-5">
      <PageHeader screenId="O05" title="Health & audit" subtitle="Monitor background PostgreSQL job leases and isolated staff audit events." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
          <div className="border-b border-[#E1E7EF] px-4 py-3 text-[14px] font-medium">Background jobs</div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2">Kind</th><th className="px-4 py-2">Attempts</th><th className="px-4 py-2">State</th></tr></thead>
            <tbody className="divide-y divide-[#E1E7EF]">
              {jobs.length === 0 ? <tr><td colSpan={3} className="px-4 py-6 text-center text-[#526579]">No queued jobs.</td></tr> : jobs.map((j) => (
                <tr key={j.job_id}><td className="px-4 py-2 font-mono text-[12px]">{j.kind}</td><td className="px-4 py-2 tabular-nums">{j.attempts}</td><td className="px-4 py-2"><StatusPill tone={j.done_at ? "success" : j.last_error_code ? "danger" : "warning"}>{j.done_at ? "Done" : j.last_error_code ?? "Queued"}</StatusPill></td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
          <div className="border-b border-[#E1E7EF] px-4 py-3 text-[14px] font-medium">Staff audit log</div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2">Action</th><th className="px-4 py-2">Target</th><th className="px-4 py-2">Time</th></tr></thead>
            <tbody className="divide-y divide-[#E1E7EF]">
              {audits.length === 0 ? <tr><td colSpan={3} className="px-4 py-6 text-center text-[#526579]">No staff events yet.</td></tr> : audits.map((a) => (
                <tr key={a.id}><td className="px-4 py-2 font-mono text-[12px]">{a.action}</td><td className="px-4 py-2">{a.target_ref ?? "—"}</td><td className="px-4 py-2 text-[12px] text-[#526579]">{new Date(a.at_time).toLocaleString()}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
