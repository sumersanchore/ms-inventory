"use client";

import React, { useCallback, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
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
  state: string;
  number: string;
  business_date: string;
  party_name: string | null;
  external_ref: string | null;
  snapshot: { total?: string };
}

export default function PurchaseBillPage() {
  const toast = useToast();
  const [bills, setBills] = useState<Doc[]>([]);
  const [grns, setGrns] = useState<Doc[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [partyId, setPartyId] = useState("");
  const [grnDocId, setGrnDocId] = useState("");
  const [externalRef, setExternalRef] = useState("");
  const [amount, setAmount] = useState("");
  const [taxAmount, setTaxAmount] = useState("0");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([
      fetch("/api/v1/purchases"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[] };
    setBills((pj.documents ?? []).filter((d) => d.kind === "purchase_bill"));
    setGrns((pj.documents ?? []).filter((d) => d.kind === "grn"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bills;
    return bills.filter((b) =>
      [b.number, b.party_name, b.external_ref, b.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [bills, search]);

  const totalValue = useMemo(
    () => bills.reduce((s, b) => s + (Number(b.snapshot?.total) || 0), 0),
    [bills],
  );
  const billTotal = (Number(amount) || 0) + (Number(taxAmount) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bill_post",
          partyId,
          grnDocId: grnDocId || null,
          externalRef,
          amount,
          taxAmount: taxAmount || "0",
        }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Bill failed", j.message);
        return;
      }
      toast.success("Purchase bill saved", j.number);
      setExternalRef("");
      setAmount("");
      setTaxAmount("0");
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="P04"
        title="Purchase Bills"
        subtitle="Record supplier invoices to track what you owe — does not double-add stock."
        offlineMode="Online"
      />

      <div className="grid grid-cols-2 gap-3">
        <MiniStat label="Total Bills" value={bills.length} />
        <MiniStat label="Total Billed" value={formatInr(totalValue)} tone="warning" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Bills"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search bill #, supplier or invoice #…"
          primaryLabel="New bill"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={bills.length === 0 ? "No purchase bills yet" : "No matching bills"}
            description="Enter supplier invoices to track payables on your party statement."
            actionLabel="New bill"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Bill #</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Supplier Inv</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((b) => (
                  <tr key={b.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {b.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                      {b.party_name || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{b.external_ref || "—"}</td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{b.business_date}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#141517]">
                      {formatInr(b.snapshot?.total)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone="success">{b.state}</StatusPill>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <a
                        href={whatsAppShareUrl(
                          null,
                          `Purchase Bill: ${b.number}\nSupplier: ${b.party_name ?? "-"}${b.external_ref ? `\nSupplier Inv: ${b.external_ref}` : ""}\nTotal: ${formatInr(b.snapshot?.total)}\nDate: ${b.business_date}`,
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
        title="New Purchase Bill"
        subtitle="Creates a payable only — stock comes from Receive Goods."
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

            <FieldBox label="Link Goods Receipt" hint="Optional">
              <select
                value={grnDocId}
                onChange={(e) => setGrnDocId(e.target.value)}
                className="ds-control w-full text-[14px]"
              >
                <option value="">No linked receipt</option>
                {grns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.number}
                  </option>
                ))}
              </select>
            </FieldBox>

            <FieldBox label="Supplier invoice number" required>
              <input
                required
                value={externalRef}
                onChange={(e) => setExternalRef(e.target.value)}
                placeholder="e.g. INV-2026-089"
                className="ds-control w-full text-[14px]"
              />
            </FieldBox>

            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Taxable amount (₹)" required>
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
              <FieldBox label="Tax / GST (₹)">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(e.target.value)}
                  placeholder="0.00"
                  className="ds-control w-full text-[14px] tabular-nums"
                />
              </FieldBox>
            </div>

            <div className="flex items-center justify-between rounded-[5px] bg-[#FAFAF8] p-3.5 tabular-nums">
              <span className="text-[13px] font-semibold text-[#5A5F66]">Bill total</span>
              <span className="text-[18px] font-extrabold text-[#141517]">
                {formatInr(billTotal)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !partyId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving…" : "Post bill"}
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
