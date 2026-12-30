"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { FormDrawer, MiniStat, ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { MultiLineEditor, newTradeLine, type TradeLineDraft } from "@/components/trade/multi-line-editor";
import { useToast } from "@/components/toast-provider";
import { InvoicePrintModal, type CompanyPrintInfo, type InvoiceDocView } from "@/components/sales/invoice-print-view";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";
import { CancelDocModal } from "@/components/ui/cancel-doc-modal";

interface Opt {
  id: string;
  name?: string;
  sku?: string;
  supplier?: boolean;
  purchase_rate?: string | null;
  tax_rate?: string | null;
}
interface Doc extends InvoiceDocView {
  total_qty: string;
  total_amount: string;
}

export default function PurchaseOrdersPage() {
  const toast = useToast();
  const [company, setCompany] = useState<CompanyPrintInfo | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [previewDoc, setPreviewDoc] = useState<Doc | null>(null);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");

  const [partyId, setPartyId] = useState("");
  const [lines, setLines] = useState<TradeLineDraft[]>([newTradeLine()]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pr, br] = await Promise.all([
      fetch("/api/v1/purchases"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const pj = (await pr.json()) as { documents?: Doc[] };
    const bj = (await br.json()) as { legalName?: string; settings?: CompanyPrintInfo; parties?: Opt[]; items?: Opt[] };
    if (bj.settings || bj.legalName) {
      setCompany({
        legal_name: bj.legalName ?? "Your Company",
        ...(bj.settings ?? {}),
      });
    }
    setDocs((pj.documents ?? []).filter((d) => d.kind === "purchase_order"));
    const sups = (bj.parties ?? []).filter((p) => p.supplier);
    setSuppliers(sups);
    setItems(bj.items ?? []);
    if (sups[0] && !partyId) setPartyId(sups[0].id);
  }, [partyId]);

  useScheduledLoad(load);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (chip !== "all" && d.state !== chip) return false;
      if (!q) return true;
      return [d.number, d.party_name, d.business_date]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [docs, chip, search]);

  const totalValue = useMemo(
    () => docs.reduce((s, d) => s + (Number(d.total_amount) || 0), 0),
    [docs],
  );
  const openCount = docs.filter((d) => d.state === "confirmed" || d.state === "partial").length;

  const [cancelTarget, setCancelTarget] = useState<InvoiceDocView | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  async function confirmCancel(reason: string) {
    if (!cancelTarget) return;
    setCancelBusy(true);
    try {
      const res = await fetch("/api/v1/purchases", {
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const validLines = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (validLines.length === 0) {
      toast.error("Add at least one item with quantity");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "po_create",
          partyId,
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
        toast.error("Could not save order", j.message);
        return;
      }
      toast.success("Purchase order created", `${j.number} (${validLines.length} items)`);
      setLines([newTradeLine()]);
      setOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="P01"
        title="Purchase Orders"
        subtitle="Create orders for suppliers and track incoming deliveries."
        offlineMode="Queue"
        actions={
          <Link
            href="/app/p02-receive"
            className="inline-flex min-h-[40px] items-center rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 text-[13px] font-semibold text-[#22252A] hover:bg-[#FAFAF8]"
          >
            Receive goods →
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <MiniStat label="Total Orders" value={docs.length} />
        <MiniStat label="Open Orders" value={openCount} tone="primary" />
        <MiniStat label="Total Value" value={formatInr(totalValue)} tone="success" />
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Orders"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search PO number or supplier…"
          primaryLabel="New purchase order"
          onPrimary={() => setOpen(true)}
          chips={[
            { id: "all", label: "All", count: docs.length },
            { id: "confirmed", label: "Open", count: docs.filter((d) => d.state === "confirmed").length },
            { id: "partial", label: "Partial", count: docs.filter((d) => d.state === "partial").length },
          ]}
          activeChip={chip}
          onChip={setChip}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={docs.length === 0 ? "No purchase orders yet" : "No matching orders"}
            description={
              docs.length === 0
                ? "Create your first supplier order to track deliveries and bills."
                : "Try a different search or filter."
            }
            actionLabel="New purchase order"
            onAction={() => setOpen(true)}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-[14px] tabular-nums">
                <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                  <tr>
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-5 py-3">Supplier</th>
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
                      d.party_name ? `Supplier: ${d.party_name}` : "",
                      `Purchase Order: *${d.number}*`,
                      `Date: ${d.business_date}`,
                      `Total: *${formatInr(d.total_amount)}*`,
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
                  <div className="flex items-center justify-between gap-2">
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
        title="New Purchase Order"
        subtitle="Select supplier, item, quantity and rate."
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
              {suppliers.length === 0 && (
                <Link
                  href="/app/m08-parties?role=supplier"
                  className="text-[12px] font-semibold text-[#0F4C81] hover:underline"
                >
                  + Add a supplier first
                </Link>
              )}
            </FieldBox>

            <MultiLineEditor
              items={items}
              lines={lines}
              onChange={setLines}
              rateField="purchase_rate"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !partyId}
              className="min-h-[44px] flex-1 rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving…" : "Confirm order"}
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
        docTitle="Purchase Order"
        hidePaymentStatus
        onClose={() => setPreviewDoc(null)}
        onCancel={(d) => setCancelTarget(d)}
      />
      <CancelDocModal
        open={Boolean(cancelTarget)}
        docNumber={cancelTarget?.number ?? ""}
        docLabel="purchase order"
        busy={cancelBusy}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
