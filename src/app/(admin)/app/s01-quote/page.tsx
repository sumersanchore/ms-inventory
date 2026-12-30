"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, MessageCircle, ArrowRight } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { MultiLineEditor, newTradeLine, type TradeLineDraft } from "@/components/trade/multi-line-editor";
import { useToast } from "@/components/toast-provider";
import {
  InvoicePrintModal,
  type CompanyPrintInfo,
  type InvoiceDocView,
} from "@/components/sales/invoice-print-view";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";
import { CancelDocModal } from "@/components/ui/cancel-doc-modal";

interface Opt {
  id: string;
  name?: string;
  sku?: string;
  customer?: boolean;
  sales_rate?: string | null;
}
interface Doc extends InvoiceDocView {
  total_qty: string;
  total_amount: string;
}

export default function QuotationsPage() {
  const toast = useToast();
  const [company, setCompany] = useState<CompanyPrintInfo | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [previewDoc, setPreviewDoc] = useState<Doc | null>(null);
  const [customers, setCustomers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [partyId, setPartyId] = useState("");
  const [lines, setLines] = useState<TradeLineDraft[]>([newTradeLine()]);
  const [validUntil, setValidUntil] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([
      fetch("/api/v1/sales"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const sj = (await sr.json()) as { company?: CompanyPrintInfo; documents?: Doc[] };
    const bj = (await br.json()) as { parties?: Opt[]; warehouses?: { id: string; name: string }[]; items?: Opt[] };
    if (sj.company) setCompany(sj.company);
    setDocs((sj.documents ?? []).filter((d) => d.kind === "quote"));
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) =>
      [d.number, d.party_name, d.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [docs, search]);

  const totalValue = useMemo(
    () => docs.reduce((s, d) => s + (Number(d.total_amount) || 0), 0),
    [docs],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const validLines = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (validLines.length === 0) {
      toast.error("Add at least one item with quantity");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "quote_save",
          partyId,
          validUntil: validUntil || undefined,
          lines: validLines.map((l) => ({
            itemId: l.itemId,
            qty: l.qty,
            rate: l.rate || "0",
            taxRate: Number(l.taxRate) || 0,
          })),
        }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Quote failed", j.message);
        return;
      }
      toast.success("Quotation saved", `${j.number} (${validLines.length} items)`);
      setLines([newTradeLine()]);
      setValidUntil("");
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  const [cancelTarget, setCancelTarget] = useState<InvoiceDocView | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  async function confirmCancel(reason: string) {
    if (!cancelTarget) return;
    setCancelBusy(true);
    try {
      const res = await fetch("/api/v1/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "doc_cancel", docId: cancelTarget.id, reason }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) { toast.error("Cancel failed", j.message); return; }
      toast.success(`Cancelled ${cancelTarget.number}`);
      setCancelTarget(null);
      setPreviewDoc(null);
      void load();
    } finally {
      setCancelBusy(false);
    }
  }

  async function convertToOrder(d: Doc) {
    const whId = warehouses[0]?.id;
    if (!d.party_id || !whId) {
      toast.error("Cannot convert", "Missing customer or warehouse.");
      return;
    }
    const qLines = (d.lines ?? [])
      .map((l) => {
        const it = items.find((i) => i.sku === l.sku || i.name === l.item_name);
        return it
          ? { itemId: it.id, qty: String(Number(l.qty) || 1), rate: String(Number(l.rate) || 0), taxRate: Number(l.tax_rate ?? 18) }
          : null;
      })
      .filter(Boolean);
    if (qLines.length === 0) {
      toast.error("Cannot convert", "This quotation has no matching line items.");
      return;
    }
    const res = await fetch("/api/v1/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "order_confirm",
        partyId: d.party_id,
        warehouseId: whId,
        reserveStock: true,
        lines: qLines,
      }),
    });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) {
      toast.error("Conversion failed", j.message);
      return;
    }
    toast.success(`Converted ${d.number} → ${j.number}`, "Open Sales Orders to dispatch or invoice.");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="S01"
        title="Quotations"
        subtitle="Send price estimates to customers with optional validity dates."
        offlineMode="Queue"
        actions={
          <Link
            href="/app/s02-order"
            className="inline-flex min-h-[40px] items-center rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 text-[13px] font-semibold text-[#22252A] hover:bg-[#FAFAF8]"
          >
            Sales orders →
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
        <MiniStat label="Total Quotes" value={docs.length} />
        <MiniStat label="Quoted Value" value={formatInr(totalValue)} tone="primary" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Quotes"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search quote # or customer…"
          primaryLabel="New quote"
          onPrimary={() => setOpen(true)}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={docs.length === 0 ? "No quotations yet" : "No matching quotes"}
            description={
              docs.length === 0
                ? "Create your first customer quotation to share pricing."
                : "Try a different search."
            }
            actionLabel="New quote"
            onAction={() => setOpen(true)}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-[14px] tabular-nums">
                <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                  <tr>
                    <th className="px-5 py-3">Quote #</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Qty</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2DD]">
                  {visible.map((d) => {
                    const waText = [
                      company?.trade_name || company?.legal_name ? `*${company.trade_name || company.legal_name}*` : "",
                      d.party_name ? `Customer: ${d.party_name}` : "",
                      `Quotation: *${d.number}*`,
                      `Date: ${d.business_date}`,
                      `Estimated Total: *${formatInr(d.total_amount)}*`,
                    ].filter(Boolean).join("\n");
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setPreviewDoc(d)}
                        className="cursor-pointer transition hover:bg-[#FAFAF8]"
                      >
                        <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#0F4C81]">
                          {d.number}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#22252A]">
                          {d.party_name || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-[#5A5F66]">{d.business_date}</td>
                        <td className="px-5 py-3.5 text-right font-semibold">
                          {formatQtyDisplay(d.total_qty)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#141517]">
                          {formatInr(d.total_amount)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusPill tone="primary">{d.state}</StatusPill>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(d)}
                              className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#E2E2DD] bg-white px-2 text-[11.5px] font-medium text-[#22252A] hover:bg-[#F6F6F4] cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => void convertToOrder(d)}
                              title="Convert quotation to Sales Order"
                              className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#C5D6E6] bg-[#EEF3F8] px-2 text-[11.5px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
                            >
                              SO
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            <a
                              href={whatsAppShareUrl(d.party_phone, waText)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#C3DECB] bg-[#EEF6F0] px-2 text-[11.5px] font-semibold text-[#145A32] hover:bg-[#E1F0E5]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Share
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E2DD] sm:hidden">
              {visible.map((d) => (
                <div
                  key={d.id}
                  onClick={() => setPreviewDoc(d)}
                  className="cursor-pointer space-y-1.5 p-4 tabular-nums hover:bg-[#FAFAF8]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] font-bold text-[#141517]">
                      {d.number}
                    </span>
                    <StatusPill tone="primary">{d.state}</StatusPill>
                  </div>
                  <div className="text-[14px] font-semibold text-[#22252A]">
                    {d.party_name || "—"}
                  </div>
                  <div className="flex justify-between text-[13px] text-[#5A5F66]">
                    <span>{d.business_date} · Qty {formatQtyDisplay(d.total_qty)}</span>
                    <strong className="text-[#141517]">{formatInr(d.total_amount)}</strong>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <FormDrawer
        open={open}
        title="New Quotation"
        subtitle="Give a price estimate before converting to an order."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-white p-5">
            <FieldBox label="Customer" required>
              <select
                required
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="ds-control w-full text-[14px]"
              >
                <option value="">Choose customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FieldBox>

            <MultiLineEditor
              items={items}
              lines={lines}
              onChange={setLines}
              rateField="sales_rate"
            />

            <FieldBox label="Valid until" hint="Optional">
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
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
              {busy ? "Saving…" : "Save quotation"}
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

      <InvoicePrintModal
        doc={previewDoc}
        company={company}
        docTitle="Quotation"
        hidePaymentStatus
        onClose={() => setPreviewDoc(null)}
        onCancel={(d) => setCancelTarget(d)}
      />
      <CancelDocModal
        open={Boolean(cancelTarget)}
        docNumber={cancelTarget?.number ?? ""}
        docLabel="quotation"
        busy={cancelBusy}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
