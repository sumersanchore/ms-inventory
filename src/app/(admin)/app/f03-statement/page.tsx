"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Printer, MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";

interface OpenRow {
  doc_id: string;
  doc_number: string;
  party_id?: string;
  party_name: string;
  side: string;
  business_date: string;
  original_amount: string;
  settled_amount: string;
  balance_due: string;
}

function daysSince(dateStr: string): number {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}

export default function PartyStatementPage() {
  const [rows, setRows] = useState<OpenRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [partyFilter, setPartyFilter] = useState("all");
  const [sideFilter, setSideFilter] = useState<"all" | "AR" | "AP" | "credit">("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = typeof window !== "undefined" ? window.location.search : "";
      const r = await fetch(`/api/v1/finance${qs}`);
      const j = (await r.json()) as { openAmounts?: OpenRow[] };
      setRows(j.openAmounts ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  const partyNames = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) if (r.party_name) set.add(r.party_name);
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (partyFilter !== "all" && r.party_name !== partyFilter) return false;
      if (sideFilter === "AR" && r.side !== "AR") return false;
      if (sideFilter === "AP" && r.side !== "AP") return false;
      if (sideFilter === "credit" && !r.side.includes("credit")) return false;
      return true;
    });
  }, [rows, partyFilter, sideFilter]);

  const aging = useMemo(() => {
    const buckets = { b0: 0, b31: 0, b61: 0, b91: 0, total: 0 };
    for (const r of filtered) {
      const due = Number(r.balance_due) || 0;
      if (due <= 0) continue;
      const age = daysSince(r.business_date);
      buckets.total += due;
      if (age <= 30) buckets.b0 += due;
      else if (age <= 60) buckets.b31 += due;
      else if (age <= 90) buckets.b61 += due;
      else buckets.b91 += due;
    }
    return buckets;
  }, [filtered]);

  const rowsWithRunning = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => a.business_date.localeCompare(b.business_date));
    return sorted.reduce<(OpenRow & { runningBalance: number; ageDays: number })[]>((acc, r) => {
      const signed = r.side === "AR" || r.side === "supplier_credit" ? Number(r.balance_due) : -Number(r.balance_due);
      const prev = acc.length > 0 ? acc[acc.length - 1]!.runningBalance : 0;
      acc.push({ ...r, runningBalance: prev + (signed || 0), ageDays: daysSince(r.business_date) });
      return acc;
    }, []);
  }, [filtered]);

  const shareMessage = useMemo(() => {
    const label = partyFilter === "all" ? "All Parties" : partyFilter;
    return [
      `*Account Statement — ${label}*`,
      `Open items: ${filtered.length}`,
      `Total Balance Due: *${formatInr(aging.total)}*`,
      aging.b0 > 0 ? `0–30 days: ${formatInr(aging.b0)}` : "",
      aging.b31 > 0 ? `31–60 days: ${formatInr(aging.b31)}` : "",
      aging.b61 > 0 ? `61–90 days: ${formatInr(aging.b61)}` : "",
      aging.b91 > 0 ? `90+ days: ${formatInr(aging.b91)}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }, [partyFilter, filtered.length, aging]);

  return (
    <div className="space-y-4">
      <PageHeader
        screenId="F03"
        title="Party statements"
        subtitle="Filter by customer or vendor, track overdue aging buckets, print or share statements."
        offlineMode="Cached"
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <a
              href={whatsAppShareUrl("", shareMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[5px] border border-[#C3DECB] bg-[#EEF6F0] px-3 text-[12.5px] font-semibold text-[#145A32] hover:bg-[#E1F0E5]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[5px] border border-[#C9C9C2] bg-white px-3 text-[12.5px] font-medium text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <Link
              href="/app/f01-settlement"
              className="inline-flex h-9 items-center rounded-[5px] bg-[#0F4C81] px-4 text-[12.5px] font-semibold text-white hover:bg-[#0B3A63]"
            >
              Record payment
            </Link>
          </div>
        }
      />

      {/* Aging Summary Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E2E2DD] rounded-[6px] border border-[#E2E2DD] bg-white sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Total Open Balance</p>
          <p className="mt-1 text-[18px] font-bold text-[#141517] tabular-nums">{formatInr(aging.total)}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">0–30 days</p>
          <p className="mt-1 text-[18px] font-bold text-[#145A32] tabular-nums">{formatInr(aging.b0)}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">31–60 days</p>
          <p className="mt-1 text-[18px] font-bold text-[#9A5B00] tabular-nums">{formatInr(aging.b31)}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">61–90 days</p>
          <p className="mt-1 text-[18px] font-bold text-[#9A5B00] tabular-nums">{formatInr(aging.b61)}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">90+ days overdue</p>
          <p className={`mt-1 text-[18px] font-bold tabular-nums ${aging.b91 > 0 ? "text-[#B42318]" : "text-[#141517]"}`}>
            {formatInr(aging.b91)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-col gap-3 rounded-[6px] border border-[#E2E2DD] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "AR", label: "Receivable (AR)" },
              { id: "AP", label: "Payable (AP)" },
              { id: "credit", label: "Credits" },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSideFilter(c.id)}
              className={`h-8 rounded-[4px] border px-3 text-[12px] font-semibold cursor-pointer ${
                sideFilter === c.id
                  ? "border-[#0F4C81] bg-[#0F4C81] text-white"
                  : "border-[#E2E2DD] bg-[#FAFAF8] text-[#4B5057] hover:bg-white"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by party"
          value={partyFilter}
          onChange={(e) => setPartyFilter(e.target.value)}
          className="h-8 rounded-[5px] border border-[#C9C9C2] bg-white px-2.5 text-[12.5px] font-medium text-[#141517]"
        >
          <option value="all">All parties ({partyNames.length})</option>
          {partyNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {/* Statement Table */}
      <div className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        {loading ? (
          <p className="p-8 text-center text-[13px] text-[#5A5F66]">Loading statement…</p>
        ) : rowsWithRunning.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-[#5A5F66]">
            No open balances match the current filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Document</th>
                  <th className="px-4 py-2.5">Party</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Age</th>
                  <th className="px-4 py-2.5 text-right">Original</th>
                  <th className="px-4 py-2.5 text-right">Settled</th>
                  <th className="px-4 py-2.5 text-right">Balance Due</th>
                  {partyFilter !== "all" && <th className="px-4 py-2.5 text-right">Running</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEC]">
                {rowsWithRunning.map((r) => (
                  <tr key={r.doc_id} className="hover:bg-[#FAFAF8]">
                    <td className="px-4 py-2.5 text-[#5A5F66]">{r.business_date}</td>
                    <td className="px-4 py-2.5 font-mono text-[12px] font-semibold text-[#0F4C81]">
                      {r.doc_number}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#141517]">{r.party_name || "—"}</td>
                    <td className="px-4 py-2.5">
                      <StatusPill tone={r.side === "AR" ? "primary" : r.side === "AP" ? "warning" : "neutral"}>
                        {r.side}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#5A5F66]">{r.ageDays}d</td>
                    <td className="px-4 py-2.5 text-right">{formatInr(r.original_amount)}</td>
                    <td className="px-4 py-2.5 text-right text-[#145A32]">{formatInr(r.settled_amount)}</td>
                    <td className={`px-4 py-2.5 text-right font-semibold ${Number(r.balance_due) > 0 ? "text-[#B42318]" : "text-[#5A5F66]"}`}>
                      {formatInr(r.balance_due)}
                    </td>
                    {partyFilter !== "all" && (
                      <td className="px-4 py-2.5 text-right font-bold text-[#141517]">
                        {formatInr(r.runningBalance)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
