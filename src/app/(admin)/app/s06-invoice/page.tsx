"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Plus, Trash2, Eye, IndianRupee, X, Files, AlertCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, SegmentedFilter, StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { ListToolbar, FieldBox, EmptyRow } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";
import { amountInWordsInr } from "@/lib/domain/amount-in-words";
import {
  computeCustomerEarlierDue,
  findLastBilledRate,
} from "@/lib/domain/invoice-helpers";
import {
  InvoicePrintModal,
  paymentStatusLabel,
  paymentStatusTone,
  type CompanyPrintInfo,
  type InvoiceDocView,
} from "@/components/sales/invoice-print-view";
import { CancelDocModal } from "@/components/ui/cancel-doc-modal";

interface PartyOpt {
  id: string;
  name: string;
  customer?: boolean;
  gstin?: string | null;
  credit_days?: number | null;
}

interface WarehouseOpt {
  id: string;
  name: string;
  state_code?: string | null;
}

interface ItemOpt {
  id: string;
  sku?: string;
  name: string;
  unit_symbol?: string;
  tracking?: "none" | "lot" | "serial";
  sales_rate?: string | null;
  tax_rate?: string | null;
  hsn_sac?: string | null;
  owned_qty?: string | null;
}

interface LineDraft {
  uid: string;
  itemId: string;
  qty: string;
  rate: string;
  discountPct: string;
  taxRate: string;
  trackingCode: string;
  hsnSac: string;
}

const TAX_SLABS = ["0", "5", "12", "18", "28"];

const TERMS_OPTIONS = [
  { label: "Due on receipt", days: 0 },
  { label: "Net 15", days: 15 },
  { label: "Net 30", days: 30 },
  { label: "Net 45", days: 45 },
];

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function emptyLine(): LineDraft {
  return {
    uid: Math.random().toString(36).slice(2, 9),
    itemId: "",
    qty: "",
    rate: "",
    discountPct: "0",
    taxRate: "18",
    trackingCode: "",
    hsnSac: "",
  };
}

export default function InvoiceSellNowPage() {
  const toast = useToast();
  const [company, setCompany] = useState<CompanyPrintInfo | null>(null);
  const [allDocs, setAllDocs] = useState<InvoiceDocView[]>([]);
  const [customers, setCustomers] = useState<PartyOpt[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOpt[]>([]);
  const [items, setItems] = useState<ItemOpt[]>([]);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<InvoiceDocView | null>(null);
  const [payDoc, setPayDoc] = useState<InvoiceDocView | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState("bank_transfer");
  const [payRef, setPayRef] = useState("");
  const [payBusy, setPayBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");

  // Builder state
  const [mode, setMode] = useState<"sell_now" | "invoice_only">("sell_now");
  const [sourceDocId, setSourceDocId] = useState("");
  const [partyId, setPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [terms, setTerms] = useState("Net 30");
  const [dueOn, setDueOn] = useState(addDaysIso(30));
  const [poRef, setPoRef] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [notes, setNotes] = useState("");
  const [freight, setFreight] = useState("0");
  const [roundOff, setRoundOff] = useState(true);
  const [taxInclusive, setTaxInclusive] = useState(false);
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);
  // Manual Invoice Only fallback toggle
  const [manualOnly, setManualOnly] = useState(false);
  const [manualAmount, setManualAmount] = useState("");
  const [manualTaxRate, setManualTaxRate] = useState("18");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [sr, br] = await Promise.all([
      fetch("/api/v1/sales"),
      fetch("/api/v1/meta/bootstrap"),
    ]);
    const sj = (await sr.json()) as {
      company?: CompanyPrintInfo;
      documents?: InvoiceDocView[];
    };
    const bj = (await br.json()) as {
      parties?: PartyOpt[];
      warehouses?: WarehouseOpt[];
      items?: ItemOpt[];
    };
    if (sj.company) setCompany(sj.company);
    setAllDocs(sj.documents ?? []);
    const c = (bj.parties ?? []).filter((p) => p.customer);
    setCustomers(c);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (c[0] && !partyId) setPartyId(c[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
  }, [partyId, warehouseId]);

  useScheduledLoad(load);

  const docs = useMemo(
    () => allDocs.filter((d) => d.kind === "invoice" || d.kind === "sell_now"),
    [allDocs],
  );

  const importableDocs = useMemo(
    () => allDocs.filter((d) => d.kind === "sale_order" || d.kind === "dispatch"),
    [allDocs],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (chip === "sell_now" && d.kind !== "sell_now") return false;
      if (chip === "invoice" && d.kind !== "invoice") return false;
      if (chip === "unpaid" && d.payment_status !== "unpaid") return false;
      if (chip === "partial" && d.payment_status !== "partial") return false;
      if (chip === "paid" && d.payment_status !== "paid") return false;
      if (chip === "overdue" && d.payment_status !== "overdue") return false;
      if (!q) return true;
      return [d.number, d.party_name, d.business_date, d.snapshot?.poRef]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [docs, chip, search]);

  const kpis = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let outstanding = 0;
    let overdueCount = 0;
    for (const d of docs) {
      billed += Number(d.snapshot?.total ?? d.open_amount ?? 0) || 0;
      collected += Number(d.paid_amount ?? 0) || 0;
      outstanding += Number(d.balance_due ?? 0) || 0;
      if (d.payment_status === "overdue") overdueCount++;
    }
    return { billed, collected, outstanding, overdueCount };
  }, [docs]);

  // Determine Intra-state vs Inter-state live for preview
  const selectedCustomer = customers.find((c) => c.id === partyId);
  const sellerState = company?.gstin?.slice(0, 2) || company?.state_code || "";
  const buyerState = selectedCustomer?.gstin?.slice(0, 2) || "";
  const isIntra = Boolean(sellerState && buyerState && sellerState === buyerState);

  const builderEarlierDue = useMemo(
    () => computeCustomerEarlierDue(docs, partyId),
    [docs, partyId],
  );

  const previewEarlierDue = useMemo(
    () => (previewDoc?.party_id ? computeCustomerEarlierDue(docs, previewDoc.party_id, previewDoc.id).earlierDue : 0),
    [docs, previewDoc],
  );

  const calc = useMemo(() => {
    if (mode === "invoice_only" && manualOnly) {
      const entered = Number(manualAmount) || 0;
      const ratePct = Number(manualTaxRate) || 0;
      const taxable = taxInclusive && ratePct > 0 ? entered / (1 + ratePct / 100) : entered;
      const tax = taxInclusive ? entered - taxable : taxable * (ratePct / 100);
      const fr = Number(freight) || 0;
      const pre = taxable + tax + fr;
      const total = roundOff ? Math.round(pre) : pre;
      return {
        gross: taxable,
        discount: 0,
        taxable,
        cgst: isIntra ? tax / 2 : 0,
        sgst: isIntra ? tax / 2 : 0,
        igst: isIntra ? 0 : tax,
        tax,
        freight: fr,
        roundDiff: total - pre,
        total,
      };
    }
    let gross = 0;
    let discount = 0;
    let taxable = 0;
    let tax = 0;
    for (const l of lines) {
      const q = Number(l.qty) || 0;
      const r = Number(l.rate) || 0;
      const tPct = Number(l.taxRate) || 0;
      const gRaw = q * r;
      const discRaw = gRaw * ((Number(l.discountPct) || 0) / 100);
      const afterDisc = gRaw - discRaw;
      if (taxInclusive && tPct > 0) {
        const net = afterDisc / (1 + tPct / 100);
        const t = afterDisc - net;
        gross += gRaw / (1 + tPct / 100);
        discount += discRaw / (1 + tPct / 100);
        taxable += net;
        tax += t;
      } else {
        const t = afterDisc * (tPct / 100);
        gross += gRaw;
        discount += discRaw;
        taxable += afterDisc;
        tax += t;
      }
    }
    const fr = Number(freight) || 0;
    const pre = taxable + tax + fr;
    const total = roundOff ? Math.round(pre) : pre;
    return {
      gross,
      discount,
      taxable,
      cgst: isIntra ? tax / 2 : 0,
      sgst: isIntra ? tax / 2 : 0,
      igst: isIntra ? 0 : tax,
      tax,
      freight: fr,
      roundDiff: total - pre,
      total,
    };
  }, [mode, manualOnly, manualAmount, manualTaxRate, lines, freight, roundOff, isIntra, taxInclusive]);

  function openBuilder() {
    setSourceDocId("");
    setPoRef("");
    setVehicleNo("");
    setNotes("");
    setFreight("0");
    setManualAmount("");
    setManualOnly(false);
    setTaxInclusive(false);
    setLines([emptyLine()]);
    setBuilderOpen(true);
  }

  function duplicateInvoice(doc: InvoiceDocView) {
    setPreviewDoc(null);
    setSourceDocId("");
    setMode(doc.kind === "sell_now" ? "sell_now" : "invoice_only");
    if (doc.party_id) setPartyId(doc.party_id);
    setPoRef(doc.snapshot?.poRef ?? "");
    setVehicleNo("");
    setNotes(doc.snapshot?.notes ?? "");
    setFreight(doc.snapshot?.freight ? String(Number(doc.snapshot.freight)) : "0");
    setTaxInclusive(false);
    if (doc.lines && doc.lines.length > 0) {
      setManualOnly(false);
      setLines(
        doc.lines.map((l) => {
          const item = items.find((i) => i.sku === l.sku || i.name === l.item_name);
          return {
            uid: Math.random().toString(36).slice(2, 9),
            itemId: item?.id ?? "",
            qty: String(Number(l.qty) || ""),
            rate: String(Number(l.rate) || ""),
            discountPct: "0",
            taxRate: l.tax_rate ? String(Number(l.tax_rate)) : item?.tax_rate ? String(Number(item.tax_rate)) : "18",
            trackingCode: "",
            hsnSac: l.hsn_sac || item?.hsn_sac || "",
          };
        }),
      );
    } else {
      setManualOnly(true);
      setManualAmount(doc.snapshot?.net ?? "");
      setLines([emptyLine()]);
    }
    setBuilderOpen(true);
    toast.info(`Duplicated ${doc.number}`, "Update date/quantity and post when ready.");
  }

  function applyImport(docId: string) {
    setSourceDocId(docId);
    const src = importableDocs.find((d) => d.id === docId);
    if (!src) return;
    if (src.party_id) setPartyId(src.party_id);
    setPoRef(src.number);
    if (src.kind === "dispatch") {
      setMode("invoice_only"); // stock already deducted at dispatch
    }
    if (src.lines && src.lines.length > 0) {
      setManualOnly(false);
      setLines(
        src.lines.map((l) => {
          const item = items.find((i) => i.sku === l.sku || i.name === l.item_name);
          return {
            uid: Math.random().toString(36).slice(2, 9),
            itemId: item?.id ?? "",
            qty: String(Number(l.qty) || ""),
            rate: String(Number(l.rate) || ""),
            discountPct: "0",
            taxRate: l.tax_rate ? String(Number(l.tax_rate)) : item?.tax_rate ? String(Number(item.tax_rate)) : "18",
            trackingCode: "",
            hsnSac: l.hsn_sac || item?.hsn_sac || "",
          };
        }),
      );
    }
    toast.info(`Imported ${src.number}`, src.kind === "dispatch" ? "Switched to Invoice Only so stock isn't deducted twice." : "Review quantities & rates before posting.");
  }

  function updateLine(uid: string, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...patch } : l)));
  }

  function onSelectItem(uid: string, itemId: string) {
    const it = items.find((x) => x.id === itemId);
    updateLine(uid, {
      itemId,
      rate: it?.sales_rate ? String(Number(it.sales_rate)) : "",
      taxRate: it?.tax_rate ? String(Number(it.tax_rate)) : "18",
      hsnSac: it?.hsn_sac ?? "",
      trackingCode: "",
    });
  }

  async function submitInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!partyId) {
      toast.error("Select a customer");
      return;
    }

    const useLines = !(mode === "invoice_only" && manualOnly);
    const validLines = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (useLines && validLines.length === 0) {
      toast.error("Add at least one item with quantity");
      return;
    }

    setBusy(true);
    try {
      const payloadLines = validLines.map((l) => {
        const enteredRate = Number(l.rate) || 0;
        const tPct = Number(l.taxRate) || 0;
        const baseRate = taxInclusive && tPct > 0 ? enteredRate / (1 + tPct / 100) : enteredRate;
        return {
          itemId: l.itemId,
          qty: l.qty,
          rate: baseRate.toFixed(6),
          discountPct: Number(l.discountPct) || 0,
          taxRate: tPct,
          ...(l.trackingCode.trim() ? { trackingCode: l.trackingCode.trim() } : {}),
          ...(l.hsnSac.trim() ? { hsnSac: l.hsnSac.trim() } : {}),
        };
      });

      const body =
        mode === "sell_now"
          ? {
              action: "sell_now",
              partyId,
              warehouseId,
              lines: payloadLines,
              dueOn,
              terms,
              poRef,
              vehicleNo,
              notes,
              freight: Number(freight) || 0,
              roundOff,
              sourceDocId: sourceDocId || null,
            }
          : manualOnly
            ? {
                action: "invoice_only",
                partyId,
                amount: calc.taxable.toFixed(2),
                taxAmount: String(calc.tax.toFixed(2)),
                taxRate: Number(manualTaxRate) || 0,
                dispatchDocId: sourceDocId || null,
                dueOn,
                terms,
                poRef,
                vehicleNo,
                notes,
                freight: Number(freight) || 0,
                roundOff,
              }
            : {
                action: "invoice_only",
                partyId,
                lines: payloadLines,
                dispatchDocId: sourceDocId || null,
                dueOn,
                terms,
                poRef,
                vehicleNo,
                notes,
                freight: Number(freight) || 0,
                roundOff,
              };

      const res = await fetch("/api/v1/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await res.json()) as {
        ok?: boolean;
        number?: string;
        total?: string;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        toast.error("Invoice failed", j.message);
        return;
      }
      toast.success(
        mode === "sell_now" ? "Invoice posted & stock deducted" : "Invoice posted",
        `${j.number} · ${formatInr(j.total)}`,
      );
      setBuilderOpen(false);
      void load();
    } finally {
      setBusy(false);
    }
  }

  function openPayment(doc: InvoiceDocView) {
    setPayDoc(doc);
    setPayAmount(String(Number(doc.balance_due ?? 0).toFixed(2)));
    setPayMode("bank_transfer");
    setPayRef("");
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payDoc?.party_id) {
      toast.error("Missing customer on invoice");
      return;
    }
    setPayBusy(true);
    try {
      const res = await fetch("/api/v1/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "payment",
          partyId: payDoc.party_id,
          direction: "in",
          mode: payMode,
          amount: payAmount,
          targetDocId: payDoc.id,
          referenceNo: payRef || undefined,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Payment failed", j.message);
        return;
      }
      toast.success("Payment recorded", `${j.number} applied to ${payDoc.number}`);
      setPayDoc(null);
      setPreviewDoc(null);
      void load();
    } finally {
      setPayBusy(false);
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
      if (!res.ok || !j.ok) {
        toast.error("Cancel failed", j.message);
        return;
      }
      toast.success(`Cancelled ${cancelTarget.number}`);
      setCancelTarget(null);
      setPreviewDoc(null);
      void load();
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        screenId="S06"
        title="Invoices"
        subtitle="Multi-item GST tax invoices with automatic CGST/SGST vs IGST, printable A4 view, and payment tracking."
        offlineMode="Online"
      />

      {/* Unified KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E2E2DD] rounded-[6px] border border-[#E2E2DD] bg-white sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Total Invoices</p>
          <p className="mt-1 text-[19px] font-bold text-[#141517] tabular-nums">{docs.length}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Total Billed</p>
          <p className="mt-1 text-[19px] font-bold text-[#141517] tabular-nums">
            {formatInr(kpis.billed)}
          </p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Collected</p>
          <p className="mt-1 text-[19px] font-bold text-[#145A32] tabular-nums">
            {formatInr(kpis.collected)}
          </p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Balance Due</p>
          <p className="mt-1 text-[19px] font-bold text-[#0F4C81] tabular-nums">
            {formatInr(kpis.outstanding)}
          </p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Overdue</p>
          <p className={`mt-1 text-[19px] font-bold tabular-nums ${kpis.overdueCount > 0 ? "text-[#B42318]" : "text-[#141517]"}`}>
            {kpis.overdueCount}
          </p>
        </div>
      </div>

      {/* Invoices List */}
      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="All Invoices"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search invoice #, customer, PO ref…"
          primaryLabel="New invoice"
          onPrimary={openBuilder}
          chips={[
            { id: "all", label: "All", count: docs.length },
            { id: "unpaid", label: "Unpaid", count: docs.filter((d) => d.payment_status === "unpaid").length },
            { id: "partial", label: "Partial", count: docs.filter((d) => d.payment_status === "partial").length },
            { id: "paid", label: "Paid", count: docs.filter((d) => d.payment_status === "paid").length },
            { id: "overdue", label: "Overdue", count: docs.filter((d) => d.payment_status === "overdue").length },
            { id: "sell_now", label: "Sell Now" },
            { id: "invoice", label: "Invoice Only" },
          ]}
          activeChip={chip}
          onChip={setChip}
        />

        {visible.length === 0 ? (
          <EmptyRow
            title={docs.length === 0 ? "No invoices yet" : "No matching invoices"}
            description="Create a multi-item GST invoice or import from a Sales Order / Dispatch."
            actionLabel="New invoice"
            onAction={openBuilder}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px] tabular-nums">
                <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5A5F66]">
                  <tr>
                    <th className="px-4 py-2.5">Invoice #</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Date / Due</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-right">Balance</th>
                    <th className="px-4 py-2.5">Payment</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEC]">
                  {visible.map((d) => {
                    const total = Number(d.snapshot?.total ?? d.open_amount ?? 0);
                    const bal = Number(d.balance_due ?? 0);
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setPreviewDoc(d)}
                        className="cursor-pointer transition-colors hover:bg-[#FAFAF8]"
                      >
                        <td className="px-4 py-2.5 font-mono text-[12px] font-bold text-[#0F4C81]">
                          {d.number}
                          {d.snapshot?.poRef && (
                            <span className="block font-sans text-[11px] font-normal text-[#5A5F66]">
                              Ref: {d.snapshot.poRef}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#141517]">
                          {d.party_name || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[#5A5F66]">
                          <div>{d.business_date}</div>
                          {(d.due_on || d.snapshot?.dueOn) && (
                            <div className="text-[11px]">Due {d.due_on || d.snapshot?.dueOn}</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[#141517]">
                          {formatInr(total)}
                        </td>
                        <td className={`px-4 py-2.5 text-right font-semibold ${bal > 0 ? "text-[#B42318]" : "text-[#5A5F66]"}`}>
                          {bal > 0 ? formatInr(bal) : "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusPill tone={paymentStatusTone(d.payment_status)}>
                            {paymentStatusLabel(d.payment_status)}
                          </StatusPill>
                        </td>
                        <td className="px-4 py-2.5 text-[12px] text-[#5A5F66]">
                          {d.kind === "sell_now" ? "Sell Now" : "Invoice Only"}
                        </td>
                        <td
                          className="px-4 py-2.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(d)}
                              title="View / Print GST Invoice"
                              className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#E2E2DD] bg-white px-2 text-[11.5px] font-medium text-[#22252A] hover:bg-[#F6F6F4] cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateInvoice(d)}
                              title="Duplicate invoice"
                              className="inline-flex h-7 items-center justify-center rounded-[4px] border border-[#E2E2DD] bg-white px-1.5 text-[#5A5F66] hover:bg-[#F6F6F4] hover:text-[#141517] cursor-pointer"
                            >
                              <Files className="h-3.5 w-3.5" />
                            </button>
                            {bal > 0 && (
                              <button
                                type="button"
                                onClick={() => openPayment(d)}
                                title="Record payment"
                                className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#C5D6E6] bg-[#EEF3F8] px-2 text-[11.5px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
                              >
                                <IndianRupee className="h-3 w-3" />
                                Pay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E2DD] md:hidden">
              {visible.map((d) => {
                const bal = Number(d.balance_due ?? 0);
                return (
                  <div
                    key={d.id}
                    onClick={() => setPreviewDoc(d)}
                    className="space-y-1.5 p-4 tabular-nums cursor-pointer hover:bg-[#FAFAF8]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-bold text-[#0F4C81]">
                        {d.number}
                      </span>
                      <StatusPill tone={paymentStatusTone(d.payment_status)}>
                        {paymentStatusLabel(d.payment_status)}
                      </StatusPill>
                    </div>
                    <div className="text-[13.5px] font-semibold text-[#141517]">
                      {d.party_name || "—"}
                    </div>
                    <div className="flex items-center justify-between text-[12.5px] text-[#5A5F66]">
                      <span>{d.business_date}</span>
                      <span>
                        <strong className="text-[#141517]">
                          {formatInr(d.snapshot?.total ?? d.open_amount ?? 0)}
                        </strong>
                        {bal > 0 && (
                          <span className="ml-2 text-[#B42318]">Due {formatInr(bal)}</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Full-Width Multi-Item GST Invoice Builder Modal */}
      {builderOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-start justify-center overflow-y-auto bg-[#141517]/50 p-2 sm:p-5"
          onClick={() => setBuilderOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="New Sales Invoice"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1040px] overflow-hidden rounded-[6px] border border-[#C9C9C2] bg-[#F6F6F4]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E2E2DD] bg-white px-5 py-3.5">
              <div>
                <h2 className="text-[16px] font-bold text-[#141517]">New Sales Invoice</h2>
                <p className="text-[12px] text-[#5A5F66]">
                  {mode === "sell_now"
                    ? "Deducts stock immediately and creates receivable due."
                    : "Financial bill only — zero stock movement."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setBuilderOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#E2E2DD] text-[#5A5F66] hover:text-[#141517] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={submitInvoice} className="space-y-4 p-4 sm:p-5">
              {/* Mode + Import Strip */}
              <div className="flex flex-col gap-3 rounded-[6px] border border-[#E2E2DD] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <SegmentedFilter
                  ariaLabel="Invoice mode"
                  value={mode}
                  onChange={(v) => {
                    setMode(v);
                    if (v === "sell_now") setManualOnly(false);
                  }}
                  options={[
                    { value: "sell_now", label: "Sell Now (Updates Stock)" },
                    { value: "invoice_only", label: "Invoice Only (No Stock)" },
                  ]}
                />

                {importableDocs.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] font-medium text-[#5A5F66] whitespace-nowrap">
                      Import from:
                    </span>
                    <select
                      value={sourceDocId}
                      onChange={(e) => applyImport(e.target.value)}
                      className="h-8 rounded-[5px] border border-[#C9C9C2] bg-white px-2.5 text-[12px] font-medium text-[#141517]"
                    >
                      <option value="">Sales Order / Dispatch…</option>
                      {importableDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.number} · {d.party_name ?? ""} ({d.kind === "dispatch" ? "Dispatch" : "SO"})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Customer & Invoice Header Fields */}
              <div className="grid gap-3 rounded-[6px] border border-[#E2E2DD] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
                <FieldBox label="Customer" required>
                  <select
                    required
                    value={partyId}
                    onChange={(e) => setPartyId(e.target.value)}
                    className="ds-control w-full text-[13px]"
                  >
                    <option value="">Choose customer…</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.gstin ? ` (${c.gstin.slice(0, 2)})` : ""}
                      </option>
                    ))}
                  </select>
                </FieldBox>

                {mode === "sell_now" ? (
                  <FieldBox label="Warehouse" required>
                    <select
                      value={warehouseId}
                      onChange={(e) => setWarehouseId(e.target.value)}
                      className="ds-control w-full text-[13px]"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </FieldBox>
                ) : (
                  <FieldBox label="Entry type">
                    <select
                      value={manualOnly ? "manual" : "items"}
                      onChange={(e) => setManualOnly(e.target.value === "manual")}
                      className="ds-control w-full text-[13px]"
                    >
                      <option value="items">Itemised lines</option>
                      <option value="manual">Lump-sum amount</option>
                    </select>
                  </FieldBox>
                )}

                <FieldBox label="Payment terms">
                  <select
                    value={terms}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTerms(val);
                      const opt = TERMS_OPTIONS.find((t) => t.label === val);
                      if (opt) setDueOn(addDaysIso(opt.days));
                    }}
                    className="ds-control w-full text-[13px]"
                  >
                    {TERMS_OPTIONS.map((t) => (
                      <option key={t.label} value={t.label}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </FieldBox>

                <FieldBox label="Due date">
                  <input
                    type="date"
                    value={dueOn}
                    onChange={(e) => setDueOn(e.target.value)}
                    className="ds-control w-full text-[13px] tabular-nums"
                  />
                </FieldBox>

                <FieldBox label="PO Reference">
                  <input
                    value={poRef}
                    onChange={(e) => setPoRef(e.target.value)}
                    placeholder="e.g. PO-2026-44"
                    className="ds-control w-full text-[13px]"
                  />
                </FieldBox>

                <FieldBox label="Vehicle / LR #">
                  <input
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    placeholder="e.g. GJ-01-XX-1234"
                    className="ds-control w-full text-[13px]"
                  />
                </FieldBox>

                <div className="sm:col-span-2 flex flex-wrap items-end gap-2">
                  <div className="flex h-9 flex-1 min-w-[200px] items-center justify-between rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-3 text-[12px]">
                    <span className="text-[#5A5F66]">Tax:</span>
                    <span className="font-semibold text-[#141517]">
                      {isIntra ? "CGST + SGST" : "IGST"}
                      {selectedCustomer?.gstin ? ` (${selectedCustomer.gstin})` : ""}
                    </span>
                  </div>
                  <label className="flex h-9 items-center gap-2 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-3 text-[12px] font-medium text-[#22252A] cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={taxInclusive}
                      onChange={(e) => setTaxInclusive(e.target.checked)}
                    />
                    Rates include GST
                  </label>
                </div>
              </div>

              {/* Customer Earlier Dues Warning */}
              {builderEarlierDue.earlierDue > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[#E7D1AE] bg-[#FBF5EB] px-3.5 py-2 text-[12px] text-[#9A5B00]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    Earlier due from <strong>{selectedCustomer?.name}</strong>:{" "}
                    <strong className="tabular-nums">{formatInr(builderEarlierDue.earlierDue)}</strong>{" "}
                    ({builderEarlierDue.unpaidCount} unpaid
                    {builderEarlierDue.overdueCount > 0 ? `, ${builderEarlierDue.overdueCount} overdue` : ""})
                  </span>
                  <span className="font-semibold text-[#141517] tabular-nums">
                    Total after this bill: {formatInr(builderEarlierDue.earlierDue + calc.total)}
                  </span>
                </div>
              )}

              {/* Multi-Line Items Table OR Manual Lump-Sum */}
              {mode === "invoice_only" && manualOnly ? (
                <div className="grid gap-4 rounded-[6px] border border-[#E2E2DD] bg-white p-4 sm:grid-cols-2">
                  <FieldBox label="Taxable amount (₹)" required>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={manualAmount}
                      onChange={(e) => setManualAmount(e.target.value)}
                      placeholder="0.00"
                      className="ds-control w-full text-[13px] tabular-nums"
                    />
                  </FieldBox>
                  <FieldBox label="GST rate">
                    <div className="flex gap-1.5">
                      {TAX_SLABS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setManualTaxRate(t)}
                          className={`h-9 flex-1 rounded-[5px] border text-[12.5px] font-semibold cursor-pointer ${
                            manualTaxRate === t
                              ? "border-[#0F4C81] bg-[#0F4C81] text-white"
                              : "border-[#E2E2DD] bg-[#FAFAF8] text-[#22252A] hover:bg-white"
                          }`}
                        >
                          {t}%
                        </button>
                      ))}
                    </div>
                  </FieldBox>
                </div>
              ) : (
                <div className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-[12.5px] tabular-nums">
                      <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                        <tr>
                          <th className="px-3 py-2 w-[30%]">Item</th>
                          <th className="px-2 py-2 w-[10%]">Qty</th>
                          <th className="px-2 py-2 w-[13%]">Rate (₹)</th>
                          <th className="px-2 py-2 w-[9%]">Disc %</th>
                          <th className="px-2 py-2 w-[10%]">GST %</th>
                          <th className="px-2 py-2 w-[13%]">Lot / Serial</th>
                          <th className="px-3 py-2 text-right w-[11%]">Amount</th>
                          <th className="px-2 py-2 w-[4%]" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEFEC]">
                        {lines.map((l) => {
                          const it = items.find((x) => x.id === l.itemId);
                          const gRaw = (Number(l.qty) || 0) * (Number(l.rate) || 0);
                          const afterDisc = gRaw - gRaw * ((Number(l.discountPct) || 0) / 100);
                          const tPct = Number(l.taxRate) || 0;
                          const lineTotal = taxInclusive ? afterDisc : afterDisc + afterDisc * (tPct / 100);
                          const needsTracking = mode === "sell_now" && it && it.tracking && it.tracking !== "none";
                          const lastRate = it ? findLastBilledRate(docs, partyId, { sku: it.sku, name: it.name }) : null;
                          const availStock = it?.owned_qty != null ? Number(it.owned_qty) : null;
                          const qtyNum = Number(l.qty) || 0;
                          const isShort = mode === "sell_now" && availStock != null && qtyNum > availStock + 1e-6;
                          return (
                            <tr key={l.uid} className="align-top">
                              <td className="px-3 py-2">
                                <select
                                  value={l.itemId}
                                  onChange={(e) => onSelectItem(l.uid, e.target.value)}
                                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] bg-white px-2 text-[12.5px] text-[#141517]"
                                >
                                  <option value="">Select item…</option>
                                  {items.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.name}
                                      {opt.sku ? ` (${opt.sku})` : ""}
                                    </option>
                                  ))}
                                </select>
                                {it && (
                                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px]">
                                    {availStock != null && mode === "sell_now" && (
                                      <span className={isShort ? "font-semibold text-[#B42318]" : "text-[#5A5F66]"}>
                                        {isShort
                                          ? `Short by ${formatQtyDisplay(qtyNum - availStock)} ${it.unit_symbol ?? ""} (${formatQtyDisplay(availStock)} in stock)`
                                          : `In stock: ${formatQtyDisplay(availStock)} ${it.unit_symbol ?? ""}`}
                                      </span>
                                    )}
                                    {lastRate && (
                                      <button
                                        type="button"
                                        onClick={() => updateLine(l.uid, { rate: String(lastRate.rate) })}
                                        className="font-medium text-[#0F4C81] hover:underline cursor-pointer"
                                      >
                                        Last billed {formatInr(lastRate.rate)} ({lastRate.invoiceNumber}) · Use
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  value={l.qty}
                                  onChange={(e) => updateLine(l.uid, { qty: e.target.value })}
                                  placeholder="0"
                                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] px-2 text-right text-[12.5px]"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={l.rate}
                                  onChange={(e) => updateLine(l.uid, { rate: e.target.value })}
                                  placeholder="0.00"
                                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] px-2 text-right text-[12.5px]"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max="100"
                                  value={l.discountPct}
                                  onChange={(e) => updateLine(l.uid, { discountPct: e.target.value })}
                                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] px-2 text-right text-[12.5px]"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <select
                                  value={l.taxRate}
                                  onChange={(e) => updateLine(l.uid, { taxRate: e.target.value })}
                                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] bg-white px-1.5 text-[12.5px]"
                                >
                                  {TAX_SLABS.map((t) => (
                                    <option key={t} value={t}>
                                      {t}%
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  value={l.trackingCode}
                                  onChange={(e) => updateLine(l.uid, { trackingCode: e.target.value })}
                                  placeholder={needsTracking ? `Enter ${it.tracking}` : "—"}
                                  disabled={!needsTracking}
                                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] px-2 text-[12px] disabled:bg-[#FAFAF8] disabled:text-[#9CA3AF]"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-semibold text-[#141517]">
                                {formatInr(lineTotal)}
                              </td>
                              <td className="px-2 py-2 text-center">
                                {lines.length > 1 && (
                                  <button
                                    type="button"
                                    aria-label="Remove line"
                                    onClick={() => setLines((prev) => prev.filter((x) => x.uid !== l.uid))}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5A5F66] hover:bg-[#FDF2F1] hover:text-[#B42318] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="border-t border-[#EFEFEC] px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setLines((prev) => [...prev, emptyLine()])}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-dashed border-[#C9C9C2] px-3 text-[12px] font-semibold text-[#0F4C81] hover:bg-[#EEF3F8] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add item row
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom: Notes + Totals */}
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="space-y-3 rounded-[6px] border border-[#E2E2DD] bg-white p-4 lg:col-span-7">
                  <FieldBox label="Notes / Delivery instructions">
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional terms, bank details or dispatch notes printed on the invoice…"
                      className="w-full rounded-[5px] border border-[#E2E2DD] p-2.5 text-[13px] text-[#141517] focus:border-[#0F4C81] focus:outline-none"
                    />
                  </FieldBox>
                  <div className="rounded-[4px] border border-[#E2E2DD] bg-[#FAFAF8] px-3 py-2 text-[12px]">
                    <span className="font-semibold text-[#5A5F66]">Amount in words: </span>
                    <span className="font-semibold text-[#141517]">
                      {amountInWordsInr(calc.total)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 rounded-[6px] border border-[#E2E2DD] bg-white p-4 text-[12.5px] tabular-nums lg:col-span-5">
                  <div className="flex justify-between text-[#5A5F66]">
                    <span>Subtotal</span>
                    <span className="font-medium text-[#141517]">{formatInr(calc.gross)}</span>
                  </div>
                  {calc.discount > 0 && (
                    <div className="flex justify-between text-[#5A5F66]">
                      <span>Line Discounts</span>
                      <span>-{formatInr(calc.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#4B5057]">
                    <span>Taxable Amount</span>
                    <span className="font-semibold text-[#141517]">{formatInr(calc.taxable)}</span>
                  </div>
                  {isIntra ? (
                    <>
                      <div className="flex justify-between text-[#5A5F66]">
                        <span>CGST</span>
                        <span>{formatInr(calc.cgst)}</span>
                      </div>
                      <div className="flex justify-between text-[#5A5F66]">
                        <span>SGST</span>
                        <span>{formatInr(calc.sgst)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-[#5A5F66]">
                      <span>IGST</span>
                      <span>{formatInr(calc.igst)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 text-[#5A5F66]">
                    <span>Freight / Packing (₹)</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={freight}
                      onChange={(e) => setFreight(e.target.value)}
                      className="h-7 w-28 rounded-[4px] border border-[#E2E2DD] px-2 text-right text-[12.5px] text-[#141517]"
                    />
                  </div>
                  <label className="flex items-center justify-between text-[12px] text-[#5A5F66] cursor-pointer">
                    <span className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={roundOff}
                        onChange={(e) => setRoundOff(e.target.checked)}
                      />
                      Auto round off
                    </span>
                    <span>
                      {calc.roundDiff >= 0 ? `+${calc.roundDiff.toFixed(2)}` : calc.roundDiff.toFixed(2)}
                    </span>
                  </label>
                  <div className="flex justify-between border-t-2 border-[#141517] pt-2 text-[16px] font-bold text-[#141517]">
                    <span>Grand Total</span>
                    <span>{formatInr(calc.total)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E2DD] pt-3">
                <button
                  type="button"
                  onClick={() => setBuilderOpen(false)}
                  className="h-9 rounded-[5px] border border-[#C9C9C2] bg-white px-4 text-[13px] font-medium text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !partyId}
                  className="h-9 rounded-[5px] bg-[#0F4C81] px-5 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Posting…" : `Post Invoice · ${formatInr(calc.total)}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable A4 GST Tax Invoice Viewer */}
      <InvoicePrintModal
        doc={previewDoc}
        company={company}
        earlierDue={previewEarlierDue}
        onClose={() => setPreviewDoc(null)}
        onRecordPayment={openPayment}
        onDuplicate={duplicateInvoice}
        onCancel={(d) => setCancelTarget(d)}
      />

      {/* Quick Record Payment Modal */}
      {payDoc && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#141517]/50 p-4"
          onClick={() => setPayDoc(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[6px] border border-[#C9C9C2] bg-white p-5"
          >
            <h3 className="text-[16px] font-bold text-[#141517]">Record Payment</h3>
            <p className="mt-0.5 text-[12.5px] text-[#5A5F66]">
              {payDoc.number} · {payDoc.party_name} · Due{" "}
              <strong className="text-[#141517]">{formatInr(payDoc.balance_due)}</strong>
            </p>
            <form onSubmit={submitPayment} className="mt-4 space-y-3">
              <FieldBox label="Amount received (₹)" required>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="ds-control w-full text-[13px] tabular-nums"
                />
              </FieldBox>
              <FieldBox label="Payment mode">
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                  className="ds-control w-full text-[13px]"
                >
                  <option value="bank_transfer">Bank Transfer (NEFT / RTGS)</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                </select>
              </FieldBox>
              <FieldBox label="Reference / UTR #">
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional reference number"
                  className="ds-control w-full text-[13px]"
                />
              </FieldBox>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayDoc(null)}
                  className="h-9 rounded-[5px] border border-[#C9C9C2] bg-white px-4 text-[13px] font-medium text-[#22252A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payBusy}
                  className="h-9 rounded-[5px] bg-[#0F4C81] px-4 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
                >
                  {payBusy ? "Saving…" : "Save payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <CancelDocModal
        open={Boolean(cancelTarget)}
        docNumber={cancelTarget?.number ?? ""}
        docLabel="invoice"
        busy={cancelBusy}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
