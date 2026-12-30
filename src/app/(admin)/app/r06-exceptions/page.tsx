"use client";

import React, { useEffect, useState } from "react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { SectionTabBar, REPORT_TABS } from "@/components/ui/section-tab-bar";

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
    <div className="space-y-6">
      <PageHeader screenId="R06" title="Traceability & exceptions" subtitle="Audit history, recall holds, and conflicted/rejected offline commands." offlineMode="Cached" />
      <SectionTabBar tabs={REPORT_TABS} ariaLabel="Reports" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
          <h2 className="mb-3 text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Lot holds & recalls ({holds.length})</h2>
          {holds.length === 0 ? <p className="text-[13px] text-[#5A5F66]">No recalls or holds active.</p> : holds.map((h) => (
            <div key={h.id} className="flex justify-between border-b border-[#E2E2DD] py-2 text-[13px]"><span><strong>{h.code}</strong> · {h.reason}</span><StatusPill tone="danger">{h.action}</StatusPill></div>
          ))}
        </div>
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
          <h2 className="mb-3 text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Sync conflicts & rejections ({conflicts.length})</h2>
          {conflicts.length === 0 ? <p className="text-[13px] text-[#5A5F66]">No conflicts recorded.</p> : conflicts.map((c) => (
            <div key={c.id} className="flex justify-between border-b border-[#E2E2DD] py-2 text-[13px]"><span className="font-mono text-[12px]">{c.kind}</span><StatusPill tone="danger">{c.outcome}</StatusPill></div>
          ))}
        </div>
      </div>
      <div className="ds-table-wrap">
        <div className="border-b border-[#E2E2DD] px-4 py-3 text-[16px] font-bold tracking-[-0.02em] text-[#141517]">Audit trail</div>
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3">Action</th><th className="px-5 py-3">Subject</th><th className="px-5 py-3">Reason</th><th className="px-5 py-3">Time</th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {audits.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No audit events yet.</td></tr> : audits.map((a) => (
              <tr key={a.id} className="hover:bg-[#FAFAF8] transition-colors"><td className="px-5 py-3 font-mono text-[12px]">{a.action}</td><td className="px-5 py-3 font-mono text-[11px]">{a.subject}</td><td className="px-5 py-3">{a.reason ?? "—"}</td><td className="px-5 py-3 text-[12px] text-[#5A5F66]">{new Date(a.at_time).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
