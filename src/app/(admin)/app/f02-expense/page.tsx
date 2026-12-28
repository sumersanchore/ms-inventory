"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, formatInr } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";

interface Expense {
  id: string;
  number: string;
  business_date: string;
  party_name: string | null;
  snapshot: { category?: string; amount?: string; notes?: string };
}

const QUICK_CATEGORIES = [
  "Freight & Transport",
  "Electricity & Power",
  "Labour & Wages",
  "Repairs & Maintenance",
  "Packing Material",
  "Office / Other",
];

export default function ExpensesPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Expense[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Freight & Transport");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/finance");
    const j = (await r.json()) as { expenses?: Expense[] };
    setRows(j.expenses ?? []);
  }, []);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.number, r.snapshot?.category, r.snapshot?.notes, r.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [rows, search]);

  const totalAmount = useMemo(
    () => rows.reduce((s, r) => s + (Number(r.snapshot?.amount) || 0), 0),
    [rows],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "expense", category, amount, notes }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string };
      if (!res.ok || !j.ok) {
        toast.error("Failed to save expense");
        return;
      }
      toast.success("Expense saved", j.number);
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
        screenId="F02"
        title="Expenses"
        subtitle="Track freight, power, labour, repairs and other business costs."
        offlineMode="Evidence"
      />

      <div className="grid grid-cols-2 gap-3">
        <MiniStat label="Total Entries" value={rows.length} />
        <MiniStat label="Total Expenses" value={formatInr(totalAmount)} tone="warning" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Expenses"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search voucher #, category or notes…"
          primaryLabel="Add expense"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={rows.length === 0 ? "No expenses yet" : "No matching expenses"}
            description="Log transport, electricity, maintenance or overhead bills."
            actionLabel="Add expense"
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] tabular-nums">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-5 py-3">Voucher #</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Notes</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E2DD]">
                {visible.map((r) => (
                  <tr key={r.id} className="transition hover:bg-[#FAFAF8]">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#141517]">
                      {r.number}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                      {r.snapshot?.category || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{r.business_date}</td>
                    <td className="px-5 py-3.5 text-[#5A5F66]">{r.snapshot?.notes || "—"}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#141517]">
                      {formatInr(r.snapshot?.amount)}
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
        title="Add Expense"
        subtitle="Record an operating or transport cost."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <FieldBox label="Category" required>
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Type or pick below"
                className="ds-control w-full text-[14px]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      category === c
                        ? "border-[#0F4C81] bg-[#EEF3F8] text-[#0F4C81]"
                        : "border-[#E2E2DD] bg-[#FAFAF8] text-[#4B5057] hover:bg-white"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </FieldBox>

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

            <FieldBox label="Notes / Bill reference" hint="Optional">
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Transporter receipt #44"
                className="ds-control w-full text-[14px]"
              />
            </FieldBox>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving…" : "Save expense"}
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
