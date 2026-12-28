"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Ticket { id: string; subject: string; priority: string; state: string; created_at: string }
interface Grant { id: string; scope: string; reason: string; expires_at: string; revoked_at: string | null }

export default function HelpSupportPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [grantReason, setGrantReason] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/settings");
    const j = (await r.json()) as { tickets?: Ticket[]; grants?: Grant[] };
    setTickets(j.tickets ?? []);
    setGrants(j.grants ?? []);
  }, []);

  useScheduledLoad(load);

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "ticket", subject, message }) });
    if (!res.ok) { toast.error("Ticket failed"); return; }
    toast.success("Support ticket submitted");
    setSubject("");
    setMessage("");
    void load();
  }

  async function createGrant(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "grant", scope: "sync_diagnostics", reason: grantReason, hours: 24 }) });
    if (!res.ok) { toast.error("Failed to create diagnostic grant"); return; }
    toast.success("Expiring 24h support grant enabled");
    setGrantReason("");
    void load();
  }

  async function revokeGrant(grantId: string) {
    await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "revoke_grant", grantId }) });
    toast.info("Diagnostic access revoked immediately");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="C09" title="Help & support" subtitle="Submit tickets and manage revocable, expiring support diagnostic consent (off by default)." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={submitTicket} className="space-y-3 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6">
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Submit ticket</h2>
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="ds-control w-full text-[14px]" />
          <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your issue..." className="w-full rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] p-3.5 text-[14px] font-medium text-[#22252A] placeholder:text-[#94A3B8] focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12" />
          <button type="submit" className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Submit ticket</button>
        </form>

        <form onSubmit={createGrant} className="space-y-3 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6">
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#141517]">Temporary diagnostic access</h2>
          <p className="text-[12px] text-[#5A5F66]">Super Admins have zero access to your business records unless you grant temporary consent here.</p>
          <input required value={grantReason} onChange={(e) => setGrantReason(e.target.value)} placeholder="Reason for granting 24h sync diagnostics" className="ds-control w-full text-[14px]" />
          <button type="submit" className="min-h-[44px] rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer disabled:opacity-50">Grant 24h access</button>
          <ul className="divide-y divide-[#E2E2DD] text-[13px] pt-2">
            {grants.map((g) => (
              <li key={g.id} className="flex items-center justify-between py-2">
                <span>{g.scope} · {g.reason}</span>
                {g.revoked_at ? <StatusPill tone="danger">Revoked</StatusPill> : <button type="button" onClick={() => void revokeGrant(g.id)} className="text-[13px] font-bold text-[#B42318] hover:text-[#911C13] hover:underline cursor-pointer">Revoke now</button>}
              </li>
            ))}
          </ul>
        </form>
      </div>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Subject</th><th className="px-5 py-3.5">Priority</th><th className="px-5 py-3.5">State</th><th className="px-5 py-3.5">Created</th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {tickets.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No support tickets yet.</td></tr> : tickets.map((t) => (
              <tr key={t.id} className="hover:bg-[#FAFAF8] transition-colors"><td className="px-5 py-3.5 font-medium">{t.subject}</td><td className="px-5 py-3.5">{t.priority}</td><td className="px-5 py-3.5"><StatusPill tone="primary">{t.state}</StatusPill></td><td className="px-5 py-3.5 text-[12px] text-[#5A5F66]">{new Date(t.created_at).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
