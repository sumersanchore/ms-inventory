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
    <div className="space-y-5">
      <PageHeader screenId="C09" title="Help & support" subtitle="Submit tickets and manage revocable, expiring support diagnostic consent (off by default)." offlineMode="Online" />
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={submitTicket} className="space-y-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5">
          <h2 className="text-[15px] font-medium">Submit ticket</h2>
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your issue..." className="w-full rounded-[6px] border border-[#E1E7EF] p-3 text-[13px]" />
          <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Submit ticket</button>
        </form>

        <form onSubmit={createGrant} className="space-y-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5">
          <h2 className="text-[15px] font-medium">Temporary diagnostic access</h2>
          <p className="text-[12px] text-[#526579]">Support staff have zero access to your business records unless you grant temporary consent here.</p>
          <input required value={grantReason} onChange={(e) => setGrantReason(e.target.value)} placeholder="Reason for granting 24h sync diagnostics" className="h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
          <button type="submit" className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-4 text-[13px] font-medium">Grant 24h access</button>
          <ul className="divide-y divide-[#E1E7EF] text-[13px] pt-2">
            {grants.map((g) => (
              <li key={g.id} className="flex items-center justify-between py-2">
                <span>{g.scope} · {g.reason}</span>
                {g.revoked_at ? <StatusPill tone="danger">Revoked</StatusPill> : <button type="button" onClick={() => void revokeGrant(g.id)} className="text-[12px] font-medium text-[#A12222] hover:underline">Revoke now</button>}
              </li>
            ))}
          </ul>
        </form>
      </div>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Priority</th><th className="px-4 py-2.5">State</th><th className="px-4 py-2.5">Created</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {tickets.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No support tickets yet.</td></tr> : tickets.map((t) => (
              <tr key={t.id}><td className="px-4 py-2.5 font-medium">{t.subject}</td><td className="px-4 py-2.5">{t.priority}</td><td className="px-4 py-2.5"><StatusPill tone="primary">{t.state}</StatusPill></td><td className="px-4 py-2.5 text-[12px] text-[#526579]">{new Date(t.created_at).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
