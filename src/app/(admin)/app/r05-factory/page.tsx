"use client";

import React, { useEffect, useState } from "react";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { SectionTabBar, REPORT_TABS } from "@/components/ui/section-tab-bar";

interface Run { id: string; number: string; output_name: string; state: string; wip_value: string }
interface Job { id: string; number: string; processor_name: string; state: string; sent_qty: string }
interface Tool { id: string; tag: string; condition: string; holder_name: string; due_on: string }

export default function FactoryReportPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);

  useEffect(() => {
    fetch("/api/v1/reports?report=factory").then((r) => r.json()).then((j: { runs?: Run[]; jobs?: Job[]; tools?: Tool[] }) => {
      setRuns(j.runs ?? []);
      setJobs(j.jobs ?? []);
      setTools(j.tools ?? []);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader screenId="R05" title="Factory & custody" subtitle="Production WIP, external job-work vendor custody, and active tool checkouts." offlineMode="Cached" />
      <SectionTabBar tabs={REPORT_TABS} ariaLabel="Reports" />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
          <h2 className="mb-3 text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Production runs ({runs.length})</h2>
          {runs.length === 0 ? <p className="text-[13px] text-[#5A5F66]">No runs yet.</p> : runs.map((r) => (
            <div key={r.id} className="flex justify-between border-b border-[#E2E2DD] py-2 text-[13px]"><span>{r.number} · {r.output_name}</span><span className="tabular-nums font-medium">{formatInr(r.wip_value)}</span></div>
          ))}
        </div>
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
          <h2 className="mb-3 text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Job work custody ({jobs.length})</h2>
          {jobs.length === 0 ? <p className="text-[13px] text-[#5A5F66]">No challans yet.</p> : jobs.map((j) => (
            <div key={j.id} className="flex justify-between border-b border-[#E2E2DD] py-2 text-[13px]"><span>{j.number} · {j.processor_name}</span><span className="tabular-nums">{formatQtyDisplay(j.sent_qty)}</span></div>
          ))}
        </div>
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5">
          <h2 className="mb-3 text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Checked-out tools ({tools.length})</h2>
          {tools.length === 0 ? <p className="text-[13px] text-[#5A5F66]">No tools checked out.</p> : tools.map((t) => (
            <div key={t.id} className="flex justify-between border-b border-[#E2E2DD] py-2 text-[13px]"><span><strong>{t.tag}</strong> · {t.holder_name}</span><StatusPill tone="warning">{t.due_on}</StatusPill></div>
          ))}
        </div>
      </div>
    </div>
  );
}
