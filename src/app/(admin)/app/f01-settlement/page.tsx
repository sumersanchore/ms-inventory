"use client";

import React, { useCallback, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";

interface Party {
  id: string;
  name: string;
}
interface OpenDoc {
  doc_id: string;
  doc_number: string;
  party_id: string;
  side: string;
  balance_due: string;
}
interface Pay {
  id: string;
  number: string;
  business_date: string;
  party_name: string;
  direction: string;
  mode: string;
  reference_no: string | null;
  amount: string;
  unallocated: string;
}
interface Alloc {
  id: string;
  debit_number: string;
  credit_number: string;
  amount: string;
  is_voided: boolean;
}

export default function PaymentsPage() {
  const toast = useToast();
  const [parties, setParties] = useState<Party[]>([]);
  const [openDocs, setOpenDocs] = useState<OpenDoc[]>([]);
  const [payments, setPayments] = useState<Pay[]>([]);
  const [allocs, setAllocs] = useState<Alloc[]>([]);
  const [open, setOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);
  const [creditDocs, setCreditDocs] = useState<OpenDoc[]>([]);
  const [creditPartyId, setCreditPartyId] = useState("");
  const [creditDocId, setCreditDocId] = useState("");
  const [creditTargetId, setCreditTargetId] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");

  const [partyId, setPartyId] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [mode, setMode] = useState("bank_transfer");
  const [amount, setAmount] = useState("");
  const [targetDocId, setTargetDocId] = useState("");
  const [splitMap, setSplitMap] = useState<Record<string, string>>({});
  const [referenceNo, setReferenceNo] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [fr, br] = await Promise.all([
      fetch("/api/v1/finance"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const fj = (await fr.json()) as {
      payments?: Pay[];
      openAmounts?: OpenDoc[];
      allocations?: Alloc[];
    };
    const bj = (await br.json()) as { parties?: Party[] };
    setPayments(fj.payments ?? []);
    const allOpen = fj.openAmounts ?? [];
    setOpenDocs(
      allOpen.filter(
        (o) => (o.side === "AR" || o.side === "AP") && Number(o.balance_due) > 0,
      ),
    );
    setCreditDocs(
      allOpen.filter(
        (o) =>
          (o.side === "customer_credit" || o.side === "supplier_credit") &&
          Number(o.balance_due) > 0,
      ),
    );
    setAllocs(fj.allocations ?? []);
    setParties(bj.parties ?? []);
    if (bj.parties?.[0] && !partyId) setPartyId(bj.parties[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  const visiblePayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (chip !== "all" && p.direction !== chip) return false;
      if (!q) return true;
      return [p.number, p.party_name, p.reference_no, p.mode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [payments, chip, search]);

  const totalIn = useMemo(
    () => payments.filter((p) => p.direction === "in").reduce((s, p) => s + (Number(p.amount) || 0), 0),
    [payments],
  );
  const totalOut = useMemo(
    () => payments.filter((p) => p.direction === "out").reduce((s, p) => s + (Number(p.amount) || 0), 0),
    [payments],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const allocations = Object.entries(splitMap)
        .filter(([, val]) => Number(val) > 0)
        .map(([targetDocId, amt]) => ({ targetDocId, amount: amt }));

      const res = await fetch("/api/v1/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "payment",
          partyId,
          direction,
          mode,
          amount,
          targetDocId: targetDocId || null,
          allocations: allocations.length > 0 ? allocations : undefined,
          referenceNo: referenceNo || undefined,
        }),
      });
      const j = (await res.json()) as {
        ok?: boolean;
        number?: string;
        allocated?: string;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        toast.error("Payment failed", j.message);
        return;
      }
      toast.success(
        "Payment recorded",
        `${j.number} · Allocated ${formatInr(j.allocated)}`,
      );
      setReferenceNo("");
      setAmount("");
      setTargetDocId("");
      setSplitMap({});
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function submitCredit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply_credit",
          partyId: creditPartyId,
          creditDocId,
          targetDocId: creditTargetId,
          amount: creditAmount,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; amount?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Apply failed", j.message);
        return;
      }
      toast.success("Credit applied", `${formatInr(j.amount)} adjusted against bill/invoice`);
      setCreditDocId("");
      setCreditTargetId("");
      setCreditAmount("");
      setCreditOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function reverse(allocationId: string) {
    const res = await fetch("/api/v1/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reverse_allocation", allocationId }),
    });
    if (!res.ok) {
      toast.error("Reversal failed");
      return;
    }
    toast.success("Allocation reversed");
    void load();
  }

  const expectedSide = direction === "in" ? "AR" : "AP";
  const partyOpen = openDocs.filter((o) => o.party_id === partyId && o.side === expectedSide);
  const partyCredits = creditDocs.filter((c) => c.party_id === creditPartyId);
  const creditTargetSide =
    creditDocs.find((c) => c.doc_id === creditDocId)?.side === "supplier_credit" ? "AP" : "AR";
  const creditPartyOpen = openDocs.filter(
    (o) => o.party_id === creditPartyId && o.side === creditTargetSide,
  );
  const splitSum = Object.values(splitMap).reduce((s, v) => s + (Number(v) || 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="F01"
        title="Payments & Refunds"
        subtitle="Record money received or paid, split across multiple bills/invoices, or apply existing credits."
        offlineMode="Evidence"
        actions={
          creditDocs.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setCreditPartyId(creditDocs[0]?.party_id ?? "");
                setCreditOpen(true);
              }}
              className="h-9 rounded-[5px] border border-[#0F4C81]/30 bg-[#EEF3F8] px-3.5 text-[12.5px] font-semibold text-[#0F4C81] hover:bg-[#DFE9F3] cursor-pointer"
            >
              Apply Credit / Advance ({creditDocs.length})
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <MiniStat label="Received (In)" value={formatInr(totalIn)} tone="success" />
        <MiniStat label="Paid Out" value={formatInr(totalOut)} tone="warning" />
        <MiniStat label="Open Bills/Invoices" value={openDocs.length} tone="primary" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Payments"
          count={visiblePayments.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search receipt #, party or reference…"
          primaryLabel="Record payment"
          onPrimary={() => setOpen(true)}
          chips={[
            { id: "all", label: "All", count: payments.length },
            { id: "in", label: "Received", count: payments.filter((p) => p.direction === "in").length },
            { id: "out", label: "Paid Out", count: payments.filter((p) => p.direction === "out").length },
          ]}
          activeChip={chip}
          onChip={setChip}
        />

        {visiblePayments.length === 0 ? (
          <EmptyRow
            title={payments.length === 0 ? "No payments recorded yet" : "No matching payments"}
            description="Record customer receipts or supplier payments without changing stock."
            actionLabel="Record payment"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Payment #</th>
                  <th className="px-5 py-3">Party</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Mode</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visiblePayments.map((p) => (
                  <tr key={p.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {p.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">{p.party_name}</td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone={p.direction === "in" ? "success" : "warning"}>
                        {p.direction === "in" ? "Received" : "Paid"}
                      </StatusPill>
                    </td>
                    <td className="px-5 py-3.5 text-[#5A5F66] capitalize">
                      {p.mode.replace(/_/g, " ")}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#141517]">
                      {formatInr(p.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <a
                        href={whatsAppShareUrl(
                          null,
                          `Payment ${p.direction === "in" ? "Receipt" : "Advice"}: ${p.number}\nParty: ${p.party_name}\nAmount: ${formatInr(p.amount)}\nMode: ${p.mode.replace(/_/g, " ")}${p.reference_no ? `\nRef: ${p.reference_no}` : ""}\nDate: ${p.business_date}`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share receipt on WhatsApp"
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

      {allocs.length > 0 && (
        <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
          <div className="border-b border-[#E2E2DD] px-5 py-3.5 text-[15px] font-bold text-[#141517]">
            Payment Links &amp; Reversals
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Bill / Invoice</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {allocs.map((a) => (
                  <tr key={a.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3 font-mono text-[12px]">{a.debit_number}</td>
                    <td className="px-5 py-3 font-mono text-[12px]">{a.credit_number}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatInr(a.amount)}</td>
                    <td className="px-5 py-3 text-right">
                      {a.is_voided ? (
                        <StatusPill tone="danger">Reversed</StatusPill>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void reverse(a.id)}
                          className="text-[13px] font-bold text-[#B42318] hover:text-[#911C13] hover:underline cursor-pointer"
                        >
                          Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <FormDrawer
        open={open}
        title="Record Payment"
        subtitle="Log money received from a customer or paid to a supplier."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <FieldBox label="Direction" required>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "in", label: "Money Received (Customer)" },
                    { id: "out", label: "Money Paid (Supplier)" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDirection(d.id)}
                    className={`min-h-[42px] rounded-[11px] border px-3 text-[13px] font-bold transition cursor-pointer ${direction === d.id
                        ? "border-[#0F4C81] bg-[#EEF3F8] text-[#0F4C81]"
                        : "border-[#E2E2DD] bg-[#FAFAF8] text-[#4B5057] hover:bg-white"
                      }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </FieldBox>

            <FieldBox label="Party" required>
              <select
                required
                value={partyId}
                onChange={(e) => {
                  setPartyId(e.target.value);
                  setTargetDocId("");
                  setSplitMap({});
                }}
                className="ds-control w-full text-[14px]"
              >
                <option value="">Choose party…</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </FieldBox>

            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBox label="Amount (₹)" required>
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
              <FieldBox label="Mode" required>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="ds-control w-full text-[14px]"
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                </select>
              </FieldBox>
            </div>

            <FieldBox
                label="Allocate to open bills / invoices"
                hint={partyOpen.length > 0 ? `Allocated ${formatInr(splitSum)}` : "Optional — leave blank for advance"}
              >
                {partyOpen.length === 0 ? (
                  <p className="rounded-[5px] border border-dashed border-[#E2E2DD] bg-[#FAFAF8] px-3 py-2 text-[12.5px] text-[#5A5F66]">
                    No open {expectedSide} documents for this party — will be saved as an unallocated advance.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E2DD] rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] max-h-48 overflow-y-auto">
                    {partyOpen.map((o) => {
                      const checked = Number(splitMap[o.doc_id]) > 0;
                      return (
                        <div key={o.doc_id} className="flex items-center gap-2 px-3 py-2 text-[12.5px]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                const next = { ...splitMap, [o.doc_id]: o.balance_due };
                                setSplitMap(next);
                                if (!amount || Number(amount) <= 0) setAmount(o.balance_due);
                              } else {
                                const next = { ...splitMap };
                                delete next[o.doc_id];
                                setSplitMap(next);
                              }
                            }}
                            className="h-4 w-4 accent-[#0F4C81]"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-semibold text-[#141517]">{o.doc_number}</span>
                            <span className="ml-2 text-[#5A5F66]">Due {formatInr(o.balance_due)}</span>
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={o.balance_due}
                            value={splitMap[o.doc_id] ?? ""}
                            onChange={(e) => setSplitMap((prev) => ({ ...prev, [o.doc_id]: e.target.value }))}
                            placeholder="0.00"
                            className="h-7 w-24 rounded-[4px] border border-[#E2E2DD] bg-white px-2 text-right text-[12px] tabular-nums"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </FieldBox>

              <FieldBox label="Reference / UTR / Cheque #" hint="Optional">
                <input
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="e.g. UTR123456"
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
              {busy ? "Saving…" : "Record payment"}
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

      <FormDrawer
        open={creditOpen}
        onClose={() => setCreditOpen(false)}
        title="Apply Credit / Advance"
        subtitle="Adjust an existing unallocated advance, credit note, or supplier credit against an open bill or invoice."
      >
        <form onSubmit={submitCredit} className="space-y-4">
          <FieldBox label="Party" required>
            <select
              required
              value={creditPartyId}
              onChange={(e) => {
                setCreditPartyId(e.target.value);
                setCreditDocId("");
                setCreditTargetId("");
              }}
              className="ds-control w-full text-[14px]"
            >
              <option value="">Choose party…</option>
              {parties
                .filter((p) => creditDocs.some((c) => c.party_id === p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </FieldBox>

          <FieldBox label="Available Credit / Advance" required>
            <select
              required
              value={creditDocId}
              onChange={(e) => {
                const chosen = partyCredits.find((c) => c.doc_id === e.target.value);
                setCreditDocId(e.target.value);
                if (chosen) setCreditAmount(chosen.balance_due);
              }}
              className="ds-control w-full text-[14px]"
            >
              <option value="">Choose credit note or advance…</option>
              {partyCredits.map((c) => (
                <option key={c.doc_id} value={c.doc_id}>
                  {c.doc_number} (Available {formatInr(c.balance_due)})
                </option>
              ))}
            </select>
          </FieldBox>

          <FieldBox label={`Open ${creditTargetSide} Document`} required>
            <select
              required
              value={creditTargetId}
              onChange={(e) => setCreditTargetId(e.target.value)}
              className="ds-control w-full text-[14px]"
            >
              <option value="">Choose invoice / bill…</option>
              {creditPartyOpen.map((o) => (
                <option key={o.doc_id} value={o.doc_id}>
                  {o.doc_number} (Due {formatInr(o.balance_due)})
                </option>
              ))}
            </select>
          </FieldBox>

          <FieldBox label="Amount to Apply (₹)" required>
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={creditAmount}
              onChange={(e) => setCreditAmount(e.target.value)}
              placeholder="0.00"
              className="ds-control w-full text-[14px] tabular-nums"
            />
          </FieldBox>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={busy || !creditDocId || !creditTargetId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Applying…" : "Apply credit"}
            </button>
            <button
              type="button"
              onClick={() => setCreditOpen(false)}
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
