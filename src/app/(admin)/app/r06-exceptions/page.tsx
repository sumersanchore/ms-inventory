"use client";

import React, { useEffect, useState } from "react";
import { PageHeader, StatusPill } from "@/components/primitives";

interface Audit { id: string; action: string; subject: string; reason: string | null; at_time: string }
interface Hold { id: string; action: string; reason: string; code: string; created_at: string }
interface Conflict { id: string; kind: string; outcome: string; received_at: string }

export default function ExceptionsReportPage() {
  const [audits, setAudits] = useState<Audit[]>([]);
  const [holds, setHolds] = useState<Hold[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);

  useEffect(() => {
    fetch("/api/v1/reports?report=exceptions").then((r) => r.json()).then((j: { audits?: Audit[]; holds?: Hold[]; conflicts?: Conflict[] }) => {
      setAudits(j.audits ?? []);
      setHolds(j.holds ?? []);
      setConflicts(j.conflicts ?? []);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader screenId="R06" title="Traceability & exceptions" subtitle="Audit history, recall holds, and conflicted/rejected offline commands." offlineMode="Cached" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4">
          <h2 className="mb-3 text-[15px] font-medium">Lot holds & recalls ({holds.length})</h2>
          {holds.length === 0 ? <p className="text-[13px] text-[#526579]">No recalls or holds active.</p> : holds.map((h) => (
            <div key={h.id} className="flex justify-between border-b border-[#E1E7EF] py-2 text-[13px]"><span><strong>{h.code}</strong> · {h.reason}</span><StatusPill tone="danger">{h.action}</StatusPill></div>
          ))}
        </div>
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-4">
          <h2 className="mb-3 text-[15px] font-medium">Sync conflicts & rejections ({conflicts.length})</h2>
          {conflicts.length === 0 ? <p className="text-[13px] text-[#526579]">No conflicts recorded.</p> : conflicts.map((c) => (
            <div key={c.id} className="flex justify-between border-b border-[#E1E7EF] py-2 text-[13px]"><span className="font-mono text-[12px]">{c.kind}</span><StatusPill tone="danger">{c.outcome}</StatusPill></div>
          ))}
        </div>
      </div>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <div className="border-b border-[#E1E7EF] px-4 py-3 text-[14px] font-medium">Audit trail</div>
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2">Action</th><th className="px-4 py-2">Subject</th><th className="px-4 py-2">Reason</th><th className="px-4 py-2">Time</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {audits.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No audit events yet.</td></tr> : audits.map((a) => (
              <tr key={a.id}><td className="px-4 py-2 font-mono text-[12px]">{a.action}</td><td className="px-4 py-2 font-mono text-[11px]">{a.subject}</td><td className="px-4 py-2">{a.reason ?? "—"}</td><td className="px-4 py-2 text-[12px] text-[#526579]">{new Date(a.at_time).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
