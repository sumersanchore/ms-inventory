"use client";

import React, { useCallback, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { FormDrawer, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";

interface Opt {
  id: string;
  name: string;
  supplier: boolean;
}
interface Doc {
  id: string;
  kind: string;
  number: string;
  business_date: string;
  party_name: string | null;
  snapshot: { amount?: string; notes?: string };
}

export default function VendorCreditsPage() {
  const toast = useToast();
  const [credits, setCredits] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([
      fetch("/api/v1/purchases"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[] };
    setCredits((pj.documents ?? []).filter((d) => d.kind === "vendor_credit"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return credits;
    return credits.filter((c) =>
      [c.number, c.party_name, c.snapshot?.notes]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [credits, search]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "credit_post", partyId, amount, notes }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Vendor credit failed", j.message);
        return;
      }
      toast.success("Vendor credit saved", j.number);
      setAmount("");
      setNotes("");
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="P06"
        title="Vendor Credits"
        subtitle="Record supplier credit notes against open payables."
        offlineMode="Online"
      />

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Credits"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search credit # or supplier…"
          primaryLabel="New vendor credit"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={credits.length === 0 ? "No vendor credits yet" : "No matching credits"}
            description="Log supplier credit notes to reduce what you owe."
            actionLabel="New vendor credit"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Credit #</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((c) => (
                  <tr key={c.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {c.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                      {c.party_name || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{c.business_date}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#0F4C81]">
                      {formatInr(c.snapshot?.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <a
                        href={whatsAppShareUrl(
                          null,
                          `Vendor Credit: ${c.number}\nSupplier: ${c.party_name ?? "-"}\nAmount: ${formatInr(c.snapshot?.amount)}\nDate: ${c.business_date}`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share on WhatsApp"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E2E2DD] text-[#11664D] hover:bg-[#EDF7F3]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FormDrawer
        open={open}
        title="New Vendor Credit"
        subtitle="Does not change physical stock."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <FieldBox label="Supplier" required>
              <select
                required
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="ds-control w-full text-[14px]"
              >
                <option value="">Choose supplier…</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FieldBox>
            <FieldBox label="Credit amount (₹)" required>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="ds-control w-full text-[14px] tabular-nums"
              />
            </FieldBox>
            <FieldBox label="Reason / Reference" hint="Optional">
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Price difference or damaged return"
                className="ds-control w-full text-[14px]"
              />
            </FieldBox>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !partyId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving…" : "Post credit"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-[5px] border border-[#E2E2DD] bg-white px-4 text-[14px] font-semibold text-[#334155] hover:bg-[#FAFAF8] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </FormDrawer>
    </div>
  );
}
