"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Printer,
  X,
  IndianRupee,
  FileMinus2,
  MessageCircle,
  Copy,
  Check,
  Files,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
} from "lucide-react";
import { StatusPill, formatInr, formatQtyDisplay } from "@/components/primitives";
import { amountInWordsInr } from "@/lib/domain/amount-in-words";
import { buildInvoiceShareMessage, whatsAppShareUrl } from "@/lib/domain/invoice-helpers";

export interface InvoiceLineView {
  id?: string;
  sku?: string;
  item_name?: string;
  unit_symbol?: string;
  hsn_sac?: string | null;
  qty: string;
  rate: string;
  net: string;
  tax: string;
  tax_rate?: string | null;
  cgst?: string | null;
  sgst?: string | null;
  igst?: string | null;
}

export interface InvoiceDocView {
  id: string;
  kind: string;
  state: string;
  number: string;
  business_date: string;
  due_on?: string | null;
  party_id?: string | null;
  party_name: string | null;
  party_gstin?: string | null;
  party_phone?: string | null;
  party_email?: string | null;
  party_address?: string | null;
  party_state_code?: string | null;
  open_amount?: string | null;
  paid_amount?: string;
  balance_due?: string;
  payment_status?: string;
  lines?: InvoiceLineView[];
  snapshot?: {
    gross?: string;
    discountTotal?: string;
    net?: string;
    tax?: string;
    cgst?: string;
    sgst?: string;
    igst?: string;
    freight?: string;
    roundOff?: string;
    total?: string;
    supplyType?: string;
    dueOn?: string;
    terms?: string;
    poRef?: string;
    vehicleNo?: string;
    notes?: string;
  };
}

export interface CompanyPrintInfo {
  legal_name: string;
  trade_name?: string | null;
  gstin?: string | null;
  state_code?: string | null;
  address?: string | null;
  pin_code?: string | null;
  phone?: string | null;
  email?: string | null;
  billing?: {
    bankName?: string;
    bankAccountNo?: string;
    bankIfsc?: string;
    bankBranch?: string;
    upiId?: string;
    invoiceTerms?: string;
  } | null;
}

export type PrintTemplate = "tally" | "modern" | "boxed";

const COPY_LABELS = [
  "",
  "ORIGINAL FOR RECIPIENT",
  "DUPLICATE FOR TRANSPORTER",
  "TRIPLICATE FOR SUPPLIER",
];

const TEMPLATE_PREF_KEY = "ms-inv-print-template";

function readSavedTemplate(): PrintTemplate {
  if (typeof window === "undefined") return "tally";
  const v = window.localStorage.getItem(TEMPLATE_PREF_KEY);
  return v === "modern" || v === "boxed" || v === "tally" ? v : "tally";
}

export function paymentStatusTone(status?: string): "success" | "warning" | "danger" | "primary" | "neutral" {
  if (status === "paid") return "success";
  if (status === "partial") return "warning";
  if (status === "overdue") return "danger";
  if (status === "unpaid") return "primary";
  return "neutral";
}

export function paymentStatusLabel(status?: string): string {
  if (status === "paid") return "Paid";
  if (status === "partial") return "Partial";
  if (status === "overdue") return "Overdue";
  if (status === "unpaid") return "Unpaid";
  return "—";
}

interface PrintOpts {
  showHsn: boolean;
  showTaxCols: boolean;
  showWords: boolean;
  showHsnSummary: boolean;
  showSignatory: boolean;
  compact: boolean;
  copyLabel: string;
}

interface ComputedCtx {
  doc: InvoiceDocView;
  company: CompanyPrintInfo | null;
  businessName: string;
  lines: InvoiceLineView[];
  net: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  freight: number;
  roundOff: number;
  discountTotal: number;
  total: number;
  paid: number;
  balance: number;
  isIntra: boolean;
  hsnRows: { hsn: string; rate: string; taxable: number; cgst: number; sgst: number; igst: number }[];
  docTitle: string;
  opts: PrintOpts;
}

const fmtNum = (n: number) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Number.isFinite(n) ? n : 0,
  );

/* ──────────────────────────────────────────────────────────
 * MINI TEMPLATE THUMBNAILS (visual picker in sidebar)
 * ────────────────────────────────────────────────────────── */
function TemplateThumb({ id, active }: { id: PrintTemplate; active: boolean }) {
  const stroke = active ? "bg-[#0F4C81]" : "bg-[#C9C9C2]";
  const line = active ? "bg-[#9BB8D3]" : "bg-[#E2E2DD]";
  if (id === "modern") {
    return (
      <div className="flex h-12 w-full flex-col gap-1 rounded-[3px] border border-[#E2E2DD] bg-white p-1.5">
        <div className="flex justify-between">
          <span className={`h-1.5 w-8 rounded-[1px] ${stroke}`} />
          <span className={`h-1.5 w-5 rounded-[1px] ${line}`} />
        </div>
        <div className={`h-2 w-full rounded-[1px] ${stroke} opacity-80`} />
        <div className="space-y-1">
          <div className={`h-1 w-full rounded-[1px] ${line}`} />
          <div className={`h-1 w-4/5 rounded-[1px] ${line}`} />
        </div>
      </div>
    );
  }
  if (id === "boxed") {
    return (
      <div className={`flex h-12 w-full flex-col rounded-[2px] border-2 ${active ? "border-[#0F4C81]" : "border-[#9CA3AF]"} bg-white p-1`}>
        <div className="border-b border-[#D1D5DB] pb-0.5 text-center">
          <span className={`mx-auto block h-1 w-7 ${stroke}`} />
        </div>
        <div className="grid flex-1 grid-cols-3 divide-x divide-[#D1D5DB] border-b border-[#D1D5DB]">
          <div />
          <div />
          <div />
        </div>
        <div className="flex justify-end pt-0.5">
          <span className={`h-1.5 w-6 ${stroke}`} />
        </div>
      </div>
    );
  }
  return (
    <div className={`flex h-12 w-full flex-col rounded-[2px] border ${active ? "border-[#0F4C81]" : "border-[#9CA3AF]"} bg-white p-0.5`}>
      <div className="grid grid-cols-2 border-b border-[#D1D5DB] pb-0.5 gap-0.5">
        <span className={`h-2 w-full ${line}`} />
        <span className={`h-2 w-full ${line}`} />
      </div>
      <div className="grid flex-1 grid-cols-4 divide-x divide-[#D1D5DB]">
        <div />
        <div />
        <div />
        <div />
      </div>
      <div className="mt-0.5 flex justify-between border-t border-[#D1D5DB] pt-0.5">
        <span className={`h-1 w-5 ${line}`} />
        <span className={`h-1.5 w-6 ${stroke}`} />
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
 * TEMPLATE 1: Classic Tally GST Grid
 * ────────────────────────────────────────────────────────── */
function TallyTemplate({ c }: { c: ComputedCtx }) {
  const { doc, company, businessName, lines, net, cgst, sgst, igst, tax, freight, roundOff, discountTotal, total, paid, balance, isIntra, hsnRows, opts } = c;
  const snap = doc.snapshot ?? {};
  const pad = opts.compact ? "py-1 px-2" : "py-1.5 px-2.5";
  const fillerCount = Math.max(0, (opts.compact ? 4 : 6) - Math.max(lines.length, 1));
  const B = "border-[#1f2937]";

  return (
    <div className="bg-white text-[#111827] text-[11px] leading-snug">
      <div className="mb-2 flex items-center justify-between">
        <span className="w-40" />
        <span className="text-[14px] font-bold uppercase tracking-[0.08em]">{c.docTitle}</span>
        <span className="w-40 text-right text-[9.5px] italic text-[#4b5563]">
          {opts.copyLabel}
        </span>
      </div>

      <div className={`border ${B}`}>
        {/* Top Split: Seller & Invoice Meta Grid */}
        <div className={`grid grid-cols-12 border-b ${B}`}>
          <div className={`col-span-6 border-r ${B} p-2.5`}>
            <p className="text-[13.5px] font-bold text-[#111827]">{businessName}</p>
            {company?.address && (
              <p className="mt-0.5 text-[10.5px] text-[#374151]">
                {company.address}
                {company.pin_code ? ` - ${company.pin_code}` : ""}
              </p>
            )}
            <div className="mt-1.5 space-y-0.5 text-[10.5px] text-[#1f2937]">
              {company?.gstin && (
                <p>GSTIN/UIN: <span className="font-mono font-semibold">{company.gstin}</span></p>
              )}
              {company?.state_code && <p>State Code: {company.state_code}</p>}
              {(company?.phone || company?.email) && (
                <p>
                  {company.phone ? `Ph: ${company.phone}` : ""}
                  {company.phone && company.email ? " · " : ""}
                  {company.email ?? ""}
                </p>
              )}
            </div>
          </div>

          <div className="col-span-6 grid grid-cols-2 text-[10.5px]">
            <div className={`border-b border-r ${B} p-2`}>
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Invoice No.</p>
              <p className="mt-0.5 font-mono font-bold text-[#111827]">{doc.number}</p>
            </div>
            <div className={`border-b ${B} p-2`}>
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Dated</p>
              <p className="mt-0.5 font-bold tabular-nums">{doc.business_date}</p>
            </div>
            <div className={`border-b border-r ${B} p-2`}>
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Payment Terms</p>
              <p className="mt-0.5 font-semibold">{snap.terms || "—"}</p>
            </div>
            <div className={`border-b ${B} p-2`}>
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Due Date</p>
              <p className="mt-0.5 font-semibold tabular-nums">{doc.due_on || snap.dueOn || "—"}</p>
            </div>
            <div className={`border-r ${B} p-2`}>
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Buyer&apos;s PO Ref.</p>
              <p className="mt-0.5 font-semibold">{snap.poRef || "—"}</p>
            </div>
            <div className="p-2">
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Vehicle / LR No.</p>
              <p className="mt-0.5 font-semibold">{snap.vehicleNo || "—"}</p>
            </div>
          </div>
        </div>

        {/* Buyer Box */}
        <div className={`grid grid-cols-12 border-b ${B}`}>
          <div className={`col-span-8 border-r ${B} p-2.5`}>
            <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Buyer (Bill to)</p>
            <p className="mt-0.5 text-[13px] font-bold text-[#111827]">{doc.party_name || "Customer"}</p>
            {doc.party_address && <p className="text-[10.5px] text-[#374151]">{doc.party_address}</p>}
            <div className="mt-1 flex flex-wrap gap-x-4 text-[10.5px]">
              {doc.party_gstin && (
                <span>GSTIN/UIN: <span className="font-mono font-semibold">{doc.party_gstin}</span></span>
              )}
              {doc.party_state_code && <span>Place of Supply Code: {doc.party_state_code}</span>}
              {doc.party_phone && <span>Ph: {doc.party_phone}</span>}
            </div>
          </div>
          <div className="col-span-4 p-2.5 text-[10.5px]">
            <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Supply &amp; Status</p>
            <p className="mt-0.5 font-semibold">{isIntra ? "Intra-State (CGST + SGST)" : "Inter-State (IGST)"}</p>
            <p className="mt-0.5 font-semibold">
              {paymentStatusLabel(doc.payment_status)}
              {paid > 0 ? ` · Paid ${formatInr(paid)}` : ""}
            </p>
            {balance > 0 && (
              <p className="font-bold text-[#991b1b] tabular-nums">Bal. Due: {formatInr(balance)}</p>
            )}
          </div>
        </div>

        {/* Item Table */}
        <table className="w-full border-collapse tabular-nums">
          <thead>
            <tr className={`border-b ${B} bg-[#f3f4f6] text-[10px] font-bold text-[#111827]`}>
              <th className={`border-r ${B} px-1.5 py-2 text-center w-8`}>Sl</th>
              <th className={`border-r ${B} px-2.5 py-2 text-left`}>Description of Goods / Services</th>
              {opts.showHsn && <th className={`border-r ${B} px-2 py-2 text-center w-16`}>HSN/SAC</th>}
              <th className={`border-r ${B} px-2 py-2 text-right w-20`}>Quantity</th>
              <th className={`border-r ${B} px-2 py-2 text-right w-20`}>Rate</th>
              {opts.showTaxCols && <th className={`border-r ${B} px-1.5 py-2 text-center w-12`}>GST</th>}
              <th className="px-2.5 py-2 text-right w-24">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr>
                <td className={`border-r ${B} ${pad} text-center`}>1</td>
                <td className={`border-r ${B} ${pad} font-semibold`}>Invoice charges / billing</td>
                {opts.showHsn && <td className={`border-r ${B} ${pad} text-center`}>—</td>}
                <td className={`border-r ${B} ${pad} text-right`}>1</td>
                <td className={`border-r ${B} ${pad} text-right`}>{fmtNum(net)}</td>
                {opts.showTaxCols && <td className={`border-r ${B} ${pad} text-center`}>—</td>}
                <td className={`${pad} text-right font-semibold`}>{fmtNum(net)}</td>
              </tr>
            ) : (
              lines.map((l, idx) => (
                <tr key={l.id ?? idx}>
                  <td className={`border-r ${B} ${pad} text-center`}>{idx + 1}</td>
                  <td className={`border-r ${B} ${pad}`}>
                    <span className="font-semibold">{l.item_name ?? "Item"}</span>
                    {l.sku && <span className="ml-1.5 font-mono text-[9.5px] text-[#4b5563]">({l.sku})</span>}
                  </td>
                  {opts.showHsn && (
                    <td className={`border-r ${B} ${pad} text-center font-mono text-[10px]`}>
                      {l.hsn_sac || "—"}
                    </td>
                  )}
                  <td className={`border-r ${B} ${pad} text-right whitespace-nowrap`}>
                    {formatQtyDisplay(l.qty)} {l.unit_symbol ?? ""}
                  </td>
                  <td className={`border-r ${B} ${pad} text-right`}>{fmtNum(Number(l.rate))}</td>
                  {opts.showTaxCols && (
                    <td className={`border-r ${B} ${pad} text-center`}>
                      {l.tax_rate != null ? `${Number(l.tax_rate)}%` : "—"}
                    </td>
                  )}
                  <td className={`${pad} text-right font-semibold`}>{fmtNum(Number(l.net))}</td>
                </tr>
              ))
            )}

            {Array.from({ length: fillerCount }).map((_, i) => (
              <tr key={`fill-${i}`} className={opts.compact ? "h-4" : "h-6"}>
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B}`} />
                {opts.showHsn && <td className={`border-r ${B}`} />}
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B}`} />
                {opts.showTaxCols && <td className={`border-r ${B}`} />}
                <td />
              </tr>
            ))}

            {discountTotal > 0 && (
              <tr>
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B} px-2.5 py-0.5 text-right italic`}>Less: Line Discount</td>
                {opts.showHsn && <td className={`border-r ${B}`} />}
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B}`} />
                {opts.showTaxCols && <td className={`border-r ${B}`} />}
                <td className="px-2.5 py-0.5 text-right font-semibold">-{fmtNum(discountTotal)}</td>
              </tr>
            )}
            {isIntra ? (
              <>
                <tr>
                  <td className={`border-r ${B}`} />
                  <td className={`border-r ${B} px-2.5 py-0.5 text-right font-bold italic`}>Output CGST</td>
                  {opts.showHsn && <td className={`border-r ${B}`} />}
                  <td className={`border-r ${B}`} />
                  <td className={`border-r ${B}`} />
                  {opts.showTaxCols && <td className={`border-r ${B}`} />}
                  <td className="px-2.5 py-0.5 text-right font-semibold">{fmtNum(cgst)}</td>
                </tr>
                <tr>
                  <td className={`border-r ${B}`} />
                  <td className={`border-r ${B} px-2.5 py-0.5 text-right font-bold italic`}>Output SGST</td>
                  {opts.showHsn && <td className={`border-r ${B}`} />}
                  <td className={`border-r ${B}`} />
                  <td className={`border-r ${B}`} />
                  {opts.showTaxCols && <td className={`border-r ${B}`} />}
                  <td className="px-2.5 py-0.5 text-right font-semibold">{fmtNum(sgst)}</td>
                </tr>
              </>
            ) : (
              <tr>
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B} px-2.5 py-0.5 text-right font-bold italic`}>Output IGST</td>
                {opts.showHsn && <td className={`border-r ${B}`} />}
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B}`} />
                {opts.showTaxCols && <td className={`border-r ${B}`} />}
                <td className="px-2.5 py-0.5 text-right font-semibold">{fmtNum(igst || tax)}</td>
              </tr>
            )}
            {freight > 0 && (
              <tr>
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B} px-2.5 py-0.5 text-right italic`}>Freight / Packing</td>
                {opts.showHsn && <td className={`border-r ${B}`} />}
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B}`} />
                {opts.showTaxCols && <td className={`border-r ${B}`} />}
                <td className="px-2.5 py-0.5 text-right font-semibold">{fmtNum(freight)}</td>
              </tr>
            )}
            {roundOff !== 0 && (
              <tr>
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B} px-2.5 py-0.5 text-right italic`}>Round Off</td>
                {opts.showHsn && <td className={`border-r ${B}`} />}
                <td className={`border-r ${B}`} />
                <td className={`border-r ${B}`} />
                {opts.showTaxCols && <td className={`border-r ${B}`} />}
                <td className="px-2.5 py-0.5 text-right font-semibold">
                  {roundOff > 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}
                </td>
              </tr>
            )}

            <tr className={`border-t border-b ${B} bg-[#f3f4f6] font-bold`}>
              <td className={`border-r ${B}`} />
              <td className={`border-r ${B} px-2.5 py-2 text-right`}>Total</td>
              {opts.showHsn && <td className={`border-r ${B}`} />}
              <td className={`border-r ${B}`} />
              <td className={`border-r ${B}`} />
              {opts.showTaxCols && <td className={`border-r ${B}`} />}
              <td className="px-2.5 py-2 text-right text-[13px]">{formatInr(total)}</td>
            </tr>
          </tbody>
        </table>

        {opts.showWords && (
          <div className={`flex items-start justify-between border-b ${B} px-2.5 py-2`}>
            <div>
              <p className="text-[9px] uppercase tracking-wide text-[#4b5563]">Amount Chargeable (in words)</p>
              <p className="font-bold text-[#111827]">{amountInWordsInr(total)}</p>
            </div>
            <span className="text-[9.5px] italic text-[#4b5563]">E. &amp; O.E</span>
          </div>
        )}

        {opts.showHsnSummary && hsnRows.length > 0 && (
          <div className={`border-b ${B}`}>
            <table className="w-full border-collapse text-[10px] tabular-nums">
              <thead>
                <tr className={`border-b ${B} bg-[#f9fafb] font-bold`}>
                  <th className={`border-r ${B} px-2.5 py-1.5 text-left`}>HSN/SAC</th>
                  <th className={`border-r ${B} px-2.5 py-1.5 text-right`}>Taxable Value</th>
                  {isIntra ? (
                    <>
                      <th className={`border-r ${B} px-2.5 py-1.5 text-right`}>CGST</th>
                      <th className={`border-r ${B} px-2.5 py-1.5 text-right`}>SGST</th>
                    </>
                  ) : (
                    <th className={`border-r ${B} px-2.5 py-1.5 text-right`}>IGST</th>
                  )}
                  <th className="px-2.5 py-1.5 text-right">Total Tax</th>
                </tr>
              </thead>
              <tbody>
                {hsnRows.map((h) => (
                  <tr key={`${h.hsn}-${h.rate}`} className="border-b border-[#d1d5db]">
                    <td className={`border-r ${B} px-2.5 py-1 font-mono`}>
                      {h.hsn} <span className="font-sans text-[#4b5563]">({h.rate}%)</span>
                    </td>
                    <td className={`border-r ${B} px-2.5 py-1 text-right`}>{fmtNum(h.taxable)}</td>
                    {isIntra ? (
                      <>
                        <td className={`border-r ${B} px-2.5 py-1 text-right`}>{fmtNum(h.cgst)}</td>
                        <td className={`border-r ${B} px-2.5 py-1 text-right`}>{fmtNum(h.sgst)}</td>
                      </>
                    ) : (
                      <td className={`border-r ${B} px-2.5 py-1 text-right`}>{fmtNum(h.igst)}</td>
                    )}
                    <td className="px-2.5 py-1 text-right font-semibold">
                      {fmtNum(isIntra ? h.cgst + h.sgst : h.igst)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#f9fafb] font-bold">
                  <td className={`border-r ${B} px-2.5 py-1.5`}>Total</td>
                  <td className={`border-r ${B} px-2.5 py-1.5 text-right`}>{fmtNum(net)}</td>
                  {isIntra ? (
                    <>
                      <td className={`border-r ${B} px-2.5 py-1.5 text-right`}>{fmtNum(cgst)}</td>
                      <td className={`border-r ${B} px-2.5 py-1.5 text-right`}>{fmtNum(sgst)}</td>
                    </>
                  ) : (
                    <td className={`border-r ${B} px-2.5 py-1.5 text-right`}>{fmtNum(igst || tax)}</td>
                  )}
                  <td className="px-2.5 py-1.5 text-right">{fmtNum(tax)}</td>
                </tr>
              </tbody>
            </table>
            {opts.showWords && (
              <div className="px-2.5 py-1.5 text-[10px]">
                <span className="text-[#4b5563]">Tax Amount (in words): </span>
                <span className="font-bold">{amountInWordsInr(tax)}</span>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-12">
          <div className={`col-span-6 border-r ${B} p-2.5 flex flex-col justify-between min-h-[88px]`}>
            <div>
              {company?.billing?.bankName && (
                <div className="mb-2 text-[9.5px] text-[#1f2937]">
                  <p className="font-bold underline">Company&apos;s Bank Details</p>
                  <p>Bank: <span className="font-semibold">{company.billing.bankName}</span>{company.billing.bankBranch ? ` (${company.billing.bankBranch})` : ""}</p>
                  {company.billing.bankAccountNo && <p>A/c No.: <span className="font-mono font-semibold">{company.billing.bankAccountNo}</span></p>}
                  {company.billing.bankIfsc && <p>IFSC: <span className="font-mono font-semibold">{company.billing.bankIfsc}</span></p>}
                  {company.billing.upiId && <p>UPI ID: <span className="font-mono font-semibold">{company.billing.upiId}</span></p>}
                </div>
              )}
              <p className="text-[9.5px] font-bold underline">Declaration</p>
              <p className="mt-0.5 text-[9.5px] text-[#374151]">
                {company?.billing?.invoiceTerms ||
                  "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct."}
              </p>
              {snap.notes && <p className="mt-1.5 text-[9.5px] font-medium">Note: {snap.notes}</p>}
            </div>
            <p className="mt-4 text-[9.5px] font-semibold text-[#374151]">
              Customer&apos;s Seal and Signature
            </p>
          </div>
          <div className="col-span-6 p-2.5 flex flex-col justify-between text-right min-h-[88px]">
            <p className="font-bold">for {businessName}</p>
            {opts.showSignatory && (
              <p className="mt-8 text-[10px] font-semibold text-[#111827]">Authorised Signatory</p>
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[9.5px] text-[#6b7280]">SUBJECT TO JURISDICTION</p>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
 * TEMPLATE 2: Modern Executive
 * ────────────────────────────────────────────────────────── */
function ModernTemplate({ c }: { c: ComputedCtx }) {
  const { doc, company, businessName, lines, net, cgst, sgst, igst, tax, freight, roundOff, discountTotal, total, paid, balance, isIntra, hsnRows, opts } = c;
  const snap = doc.snapshot ?? {};
  const pad = opts.compact ? "py-1.5 px-2.5" : "py-2.5 px-3";

  return (
    <div className="bg-white text-[#141517] text-[12px] leading-snug">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F4C81] pb-4">
        <div>
          <p className="text-[20px] font-bold tracking-[-0.02em] text-[#141517]">{businessName}</p>
          {company?.address && (
            <p className="mt-0.5 max-w-sm text-[11.5px] text-[#4B5057]">
              {company.address}
              {company.pin_code ? ` - ${company.pin_code}` : ""}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#4B5057]">
            {company?.gstin && <span>GSTIN: <strong className="font-mono text-[#141517]">{company.gstin}</strong></span>}
            {company?.phone && <span>Ph: {company.phone}</span>}
            {company?.email && <span>{company.email}</span>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#0F4C81]">
            {c.docTitle}
          </p>
          {opts.copyLabel && (
            <p className="mt-0.5 text-[9.5px] font-medium text-[#5A5F66]">{opts.copyLabel}</p>
          )}
          <p className="mt-1 font-mono text-[18px] font-bold text-[#141517]">{doc.number}</p>
          <p className="mt-0.5 text-[11.5px] text-[#4B5057] tabular-nums">
            {doc.business_date}
            {(doc.due_on || snap.dueOn) ? ` · Due ${doc.due_on || snap.dueOn}` : ""}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4 py-4">
        <div className="col-span-7 rounded-[4px] bg-[#FAFAF8] border border-[#E2E2DD] p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#5A5F66]">Bill To</p>
          <p className="mt-1 text-[14px] font-bold text-[#141517]">{doc.party_name || "Customer"}</p>
          {doc.party_address && <p className="text-[11.5px] text-[#4B5057]">{doc.party_address}</p>}
          <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[#4B5057]">
            {doc.party_gstin && <span>GSTIN: <strong className="font-mono text-[#141517]">{doc.party_gstin}</strong></span>}
            {doc.party_phone && <span>Ph: {doc.party_phone}</span>}
          </div>
        </div>
        <div className="col-span-5 rounded-[4px] border border-[#E2E2DD] p-3 text-[11.5px] space-y-1.5">
          <div className="flex justify-between"><span className="text-[#5A5F66]">Tax Type</span><span className="font-semibold">{isIntra ? "CGST + SGST" : "IGST"}</span></div>
          {snap.poRef && <div className="flex justify-between"><span className="text-[#5A5F66]">PO Ref</span><span className="font-semibold">{snap.poRef}</span></div>}
          {snap.vehicleNo && <div className="flex justify-between"><span className="text-[#5A5F66]">Vehicle / LR</span><span className="font-semibold">{snap.vehicleNo}</span></div>}
          <div className="flex justify-between"><span className="text-[#5A5F66]">Terms</span><span className="font-semibold">{snap.terms || "—"}</span></div>
        </div>
      </div>

      <table className="w-full border-collapse text-left text-[11.5px] tabular-nums">
        <thead>
          <tr className="bg-[#0F4C81] text-white text-[10px] font-bold uppercase tracking-[0.04em]">
            <th className="px-2.5 py-2.5 w-8">#</th>
            <th className="px-2.5 py-2.5">Item &amp; Description</th>
            {opts.showHsn && <th className="px-2 py-2.5 text-center">HSN</th>}
            <th className="px-2 py-2.5 text-right">Qty</th>
            <th className="px-2 py-2.5 text-right">Rate</th>
            {opts.showTaxCols && <th className="px-2 py-2.5 text-right">GST</th>}
            <th className="px-2.5 py-2.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E2DD]">
          {lines.length === 0 ? (
            <tr>
              <td className={pad}>1</td>
              <td className={`${pad} font-medium`}>Invoice billing charges</td>
              {opts.showHsn && <td className={`${pad} text-center`}>—</td>}
              <td className={`${pad} text-right`}>1</td>
              <td className={`${pad} text-right`}>{formatInr(net)}</td>
              {opts.showTaxCols && <td className={`${pad} text-right`}>{formatInr(tax)}</td>}
              <td className={`${pad} text-right font-semibold`}>{formatInr(net + tax)}</td>
            </tr>
          ) : (
            lines.map((l, idx) => (
              <tr key={l.id ?? idx}>
                <td className={`${pad} text-[#5A5F66]`}>{idx + 1}</td>
                <td className={pad}>
                  <p className="font-semibold text-[#141517]">{l.item_name ?? "Item"}</p>
                  {l.sku && <p className="font-mono text-[10px] text-[#5A5F66]">{l.sku}</p>}
                </td>
                {opts.showHsn && <td className={`${pad} text-center font-mono text-[10.5px]`}>{l.hsn_sac || "—"}</td>}
                <td className={`${pad} text-right whitespace-nowrap`}>{formatQtyDisplay(l.qty)} {l.unit_symbol ?? ""}</td>
                <td className={`${pad} text-right`}>{formatInr(l.rate)}</td>
                {opts.showTaxCols && (
                  <td className={`${pad} text-right`}>
                    {formatInr(l.tax)} {l.tax_rate != null ? <span className="text-[10px] text-[#5A5F66]">({Number(l.tax_rate)}%)</span> : null}
                  </td>
                )}
                <td className={`${pad} text-right font-semibold`}>
                  {formatInr((Number(l.net) || 0) + (opts.showTaxCols ? Number(l.tax) || 0 : 0))}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="mt-5 grid grid-cols-12 gap-4">
        <div className="col-span-7 space-y-3">
          {opts.showWords && (
            <div className="rounded-[4px] bg-[#FAFAF8] border border-[#E2E2DD] px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase text-[#5A5F66]">Amount in Words</p>
              <p className="mt-0.5 text-[12px] font-semibold">{amountInWordsInr(total)}</p>
            </div>
          )}
          {opts.showHsnSummary && hsnRows.length > 0 && (
            <div className="text-[10.5px]">
              <p className="mb-1 font-bold text-[#4B5057]">HSN Summary</p>
              <div className="grid grid-cols-4 border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 py-1.5 font-semibold">
                <span>HSN</span><span className="text-right">Taxable</span>
                <span className="text-right">{isIntra ? "CGST+SGST" : "IGST"}</span>
                <span className="text-right">Tax</span>
              </div>
              {hsnRows.map((h) => (
                <div key={`${h.hsn}-${h.rate}`} className="grid grid-cols-4 border-x border-b border-[#E2E2DD] px-2.5 py-1 tabular-nums">
                  <span className="font-mono">{h.hsn} ({h.rate}%)</span>
                  <span className="text-right">{fmtNum(h.taxable)}</span>
                  <span className="text-right">{isIntra ? `${fmtNum(h.cgst)}+${fmtNum(h.sgst)}` : fmtNum(h.igst)}</span>
                  <span className="text-right font-semibold">{fmtNum(isIntra ? h.cgst + h.sgst : h.igst)}</span>
                </div>
              ))}
            </div>
          )}
          {snap.notes && <p className="text-[11px] text-[#4B5057]"><strong>Notes:</strong> {snap.notes}</p>}
        </div>

        <div className="col-span-5">
          <div className="space-y-1.5 rounded-[4px] border border-[#E2E2DD] p-3.5 text-[12px] tabular-nums">
            {discountTotal > 0 && <div className="flex justify-between text-[#5A5F66]"><span>Discount</span><span>-{formatInr(discountTotal)}</span></div>}
            <div className="flex justify-between"><span>Taxable Amount</span><span className="font-semibold">{formatInr(net)}</span></div>
            {isIntra ? (
              <>
                <div className="flex justify-between text-[#4B5057]"><span>CGST</span><span>{formatInr(cgst)}</span></div>
                <div className="flex justify-between text-[#4B5057]"><span>SGST</span><span>{formatInr(sgst)}</span></div>
              </>
            ) : (
              <div className="flex justify-between text-[#4B5057]"><span>IGST</span><span>{formatInr(igst || tax)}</span></div>
            )}
            {freight > 0 && <div className="flex justify-between text-[#4B5057]"><span>Freight</span><span>{formatInr(freight)}</span></div>}
            {roundOff !== 0 && <div className="flex justify-between text-[#5A5F66]"><span>Round Off</span><span>{roundOff > 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}</span></div>}
            <div className="flex justify-between border-t-2 border-[#0F4C81] pt-2 text-[15px] font-bold text-[#0F4C81]">
              <span>Grand Total</span><span>{formatInr(total)}</span>
            </div>
            {paid > 0 && <div className="flex justify-between text-[#145A32]"><span>Paid</span><span>{formatInr(paid)}</span></div>}
            {balance > 0 && <div className="flex justify-between font-bold text-[#B42318]"><span>Balance Due</span><span>{formatInr(balance)}</span></div>}
          </div>
          {opts.showSignatory && (
            <div className="mt-8 text-right text-[11px]">
              <p className="font-semibold">For {businessName}</p>
              <p className="mt-7 border-t border-[#C9C9C2] pt-1 text-[#5A5F66]">Authorised Signatory</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
 * TEMPLATE 3: Ruled Box Pad
 * ────────────────────────────────────────────────────────── */
function BoxedTemplate({ c }: { c: ComputedCtx }) {
  const { doc, company, businessName, lines, net, cgst, sgst, igst, tax, freight, roundOff, total, isIntra, opts } = c;
  const snap = doc.snapshot ?? {};
  const B = "border-[#262626]";
  const pad = opts.compact ? "py-1 px-2" : "py-1.5 px-2.5";
  const filler = Math.max(0, (opts.compact ? 6 : 9) - Math.max(lines.length, 1));

  return (
    <div className={`border-2 ${B} bg-white text-[11.5px] text-[#111827]`}>
      <div className={`border-b ${B} px-4 py-3 text-center`}>
        <p className="text-[17px] font-bold uppercase tracking-wide">{businessName}</p>
        {company?.address && <p className="text-[10.5px] text-[#374151]">{company.address}{company.pin_code ? ` - ${company.pin_code}` : ""}</p>}
        <p className="mt-0.5 text-[10.5px] font-semibold">
          {company?.gstin ? `GSTIN: ${company.gstin}` : ""}
          {company?.phone ? ` · Ph: ${company.phone}` : ""}
        </p>
      </div>
      <div className={`flex items-center justify-between border-b ${B} bg-[#f3f4f6] px-3 py-1.5 text-[11px] font-bold`}>
        <span>{c.docTitle.toUpperCase()}</span>
        <span className="text-[9.5px] font-normal italic">{opts.copyLabel}</span>
      </div>
      <div className={`grid grid-cols-12 border-b ${B} text-[11px]`}>
        <div className={`col-span-7 border-r ${B} p-3`}>
          <p className="text-[10px] font-bold uppercase text-[#4b5563]">To</p>
          <p className="font-bold text-[13px]">{doc.party_name || "Customer"}</p>
          {doc.party_address && <p className="text-[#374151]">{doc.party_address}</p>}
          {doc.party_gstin && <p className="font-mono text-[10.5px]">GSTIN: {doc.party_gstin}</p>}
        </div>
        <div className="col-span-5 p-3 space-y-0.5 tabular-nums">
          <p><strong>No.:</strong> <span className="font-mono">{doc.number}</span></p>
          <p><strong>Date:</strong> {doc.business_date}</p>
          {(doc.due_on || snap.dueOn) && <p><strong>Due:</strong> {doc.due_on || snap.dueOn}</p>}
          {snap.poRef && <p><strong>PO Ref:</strong> {snap.poRef}</p>}
          {snap.vehicleNo && <p><strong>Vehicle:</strong> {snap.vehicleNo}</p>}
        </div>
      </div>

      <table className="w-full border-collapse tabular-nums">
        <thead>
          <tr className={`border-b ${B} bg-[#f3f4f6] text-[10px] font-bold uppercase`}>
            <th className={`border-r ${B} px-2 py-2 w-8 text-center`}>#</th>
            <th className={`border-r ${B} px-2.5 py-2 text-left`}>Particulars</th>
            {opts.showHsn && <th className={`border-r ${B} px-2 py-2 w-16 text-center`}>HSN</th>}
            <th className={`border-r ${B} px-2 py-2 w-20 text-right`}>Qty</th>
            <th className={`border-r ${B} px-2 py-2 w-20 text-right`}>Rate</th>
            <th className="px-2.5 py-2 w-24 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, idx) => (
            <tr key={l.id ?? idx} className="border-b border-[#d1d5db]">
              <td className={`border-r ${B} ${pad} text-center`}>{idx + 1}</td>
              <td className={`border-r ${B} ${pad} font-medium`}>{l.item_name ?? "Item"}</td>
              {opts.showHsn && <td className={`border-r ${B} ${pad} text-center font-mono text-[10px]`}>{l.hsn_sac || "—"}</td>}
              <td className={`border-r ${B} ${pad} text-right whitespace-nowrap`}>{formatQtyDisplay(l.qty)} {l.unit_symbol ?? ""}</td>
              <td className={`border-r ${B} ${pad} text-right`}>{fmtNum(Number(l.rate))}</td>
              <td className={`${pad} text-right font-semibold`}>{fmtNum(Number(l.net))}</td>
            </tr>
          ))}
          {Array.from({ length: filler }).map((_, i) => (
            <tr key={`bf-${i}`} className={`border-b border-[#e5e7eb] ${opts.compact ? "h-5" : "h-7"}`}>
              <td className={`border-r ${B}`} />
              <td className={`border-r ${B}`} />
              {opts.showHsn && <td className={`border-r ${B}`} />}
              <td className={`border-r ${B}`} />
              <td className={`border-r ${B}`} />
              <td />
            </tr>
          ))}
        </tbody>
      </table>

      <div className={`grid grid-cols-12 border-t ${B}`}>
        <div className={`col-span-7 border-r ${B} p-3 flex flex-col justify-between`}>
          {opts.showWords && (
            <div>
              <p className="text-[10px] font-bold uppercase text-[#4b5563]">In Words</p>
              <p className="font-semibold">{amountInWordsInr(total)}</p>
            </div>
          )}
          {snap.notes && <p className="mt-2 text-[10.5px] text-[#374151]">Note: {snap.notes}</p>}
        </div>
        <div className="col-span-5 divide-y divide-[#d1d5db] text-[11px] tabular-nums">
          <div className="flex justify-between px-3 py-1.5"><span>Sub Total</span><span>{fmtNum(net)}</span></div>
          {isIntra ? (
            <>
              <div className="flex justify-between px-3 py-1"><span>CGST</span><span>{fmtNum(cgst)}</span></div>
              <div className="flex justify-between px-3 py-1"><span>SGST</span><span>{fmtNum(sgst)}</span></div>
            </>
          ) : (
            <div className="flex justify-between px-3 py-1"><span>IGST</span><span>{fmtNum(igst || tax)}</span></div>
          )}
          {freight > 0 && <div className="flex justify-between px-3 py-1"><span>Freight</span><span>{fmtNum(freight)}</span></div>}
          {roundOff !== 0 && <div className="flex justify-between px-3 py-1"><span>Round Off</span><span>{roundOff > 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}</span></div>}
          <div className={`flex justify-between bg-[#f3f4f6] px-3 py-2 text-[13.5px] font-bold border-t ${B}`}>
            <span>Total</span><span>{formatInr(total)}</span>
          </div>
        </div>
      </div>

      {opts.showSignatory && (
        <div className={`flex items-end justify-between border-t ${B} px-3.5 py-4 text-[10.5px]`}>
          <span>Receiver&apos;s Signature</span>
          <div className="text-right">
            <p className="font-bold">For {businessName}</p>
            <p className="mt-6">Authorised Signatory</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
 * SPLIT-PANE PRINT PREVIEW STUDIO
 * ────────────────────────────────────────────────────────── */
export function InvoicePrintModal({
  doc,
  company,
  earlierDue = 0,
  docTitle = "Tax Invoice",
  hidePaymentStatus = false,
  onClose,
  onRecordPayment,
  onDuplicate,
  onCancel,
}: {
  doc: InvoiceDocView | null;
  company: CompanyPrintInfo | null;
  earlierDue?: number;
  docTitle?: string;
  hidePaymentStatus?: boolean;
  onClose: () => void;
  onRecordPayment?: (doc: InvoiceDocView) => void;
  onDuplicate?: (doc: InvoiceDocView) => void;
  onCancel?: (doc: InvoiceDocView) => void;
}) {
  const [template, setTemplate] = useState<PrintTemplate>(readSavedTemplate);
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [opts, setOpts] = useState<PrintOpts>({
    showHsn: true,
    showTaxCols: true,
    showWords: true,
    showHsnSummary: true,
    showSignatory: true,
    compact: false,
    copyLabel: "ORIGINAL FOR RECIPIENT",
  });

  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, onClose]);

  const ctx = useMemo<ComputedCtx | null>(() => {
    if (!doc) return null;
    const snap = doc.snapshot ?? {};
    const lines = doc.lines ?? [];
    const net = Number(snap.net ?? lines.reduce((s, l) => s + (Number(l.net) || 0), 0));
    const cgst = Number(snap.cgst ?? lines.reduce((s, l) => s + (Number(l.cgst) || 0), 0));
    const sgst = Number(snap.sgst ?? lines.reduce((s, l) => s + (Number(l.sgst) || 0), 0));
    const igst = Number(snap.igst ?? lines.reduce((s, l) => s + (Number(l.igst) || 0), 0));
    const tax = Number(snap.tax ?? cgst + sgst + igst);
    const freight = Number(snap.freight ?? 0);
    const roundOff = Number(snap.roundOff ?? 0);
    const total = Number(snap.total ?? doc.open_amount ?? net + tax + freight + roundOff);
    const discountTotal = Number(snap.discountTotal ?? 0);
    const paid = Number(doc.paid_amount ?? 0);
    const balance = Number(doc.balance_due ?? 0);
    const isIntra = snap.supplyType === "intra" || cgst > 0 || sgst > 0;

    const hsnMap = new Map<string, { hsn: string; rate: string; taxable: number; cgst: number; sgst: number; igst: number }>();
    for (const l of lines) {
      const hsn = l.hsn_sac || "—";
      const rate = String(Number(l.tax_rate ?? 0));
      const key = `${hsn}|${rate}`;
      const prev = hsnMap.get(key) ?? { hsn, rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      prev.taxable += Number(l.net) || 0;
      prev.cgst += Number(l.cgst) || 0;
      prev.sgst += Number(l.sgst) || 0;
      prev.igst += Number(l.igst) || 0;
      hsnMap.set(key, prev);
    }

    return {
      doc,
      company,
      businessName: company?.trade_name || company?.legal_name || "Your Company",
      lines,
      net,
      cgst,
      sgst,
      igst,
      tax,
      freight,
      roundOff,
      discountTotal,
      total,
      paid,
      balance,
      isIntra,
      hsnRows: Array.from(hsnMap.values()),
      docTitle,
      opts,
    };
  }, [doc, company, opts, docTitle]);

  if (!doc || !ctx) return null;

  function chooseTemplate(t: PrintTemplate) {
    setTemplate(t);
    if (typeof window !== "undefined") window.localStorage.setItem(TEMPLATE_PREF_KEY, t);
  }

  const paidPct = ctx.total > 0 ? Math.min(100, Math.round((ctx.paid / ctx.total) * 100)) : 0;
  const shareText = buildInvoiceShareMessage(doc, ctx.businessName, earlierDue);
  const waHref = whatsAppShareUrl(doc.party_phone, shareText);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const toggleItems: { key: keyof Omit<PrintOpts, "copyLabel">; label: string }[] = [
    { key: "showHsn", label: "HSN / SAC column" },
    { key: "showTaxCols", label: "GST % column" },
    { key: "showHsnSummary", label: "HSN tax summary" },
    { key: "showWords", label: "Amount in words" },
    { key: "showSignatory", label: "Signatory block" },
    { key: "compact", label: "Compact spacing" },
  ];

  return (
    <div
      className="print-studio-root fixed inset-0 z-[80] bg-[#DCDCD7]"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice Preview ${doc.number}`}
    >
      {/* Mobile Header Strip */}
      <div className="no-print flex items-center justify-between gap-2 border-b border-[#C9C9C2] bg-white px-3 py-2 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-[13px] font-bold text-[#141517]">{doc.number}</span>
          <StatusPill tone={paymentStatusTone(doc.payment_status)}>
            {paymentStatusLabel(doc.payment_status)}
          </StatusPill>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMobilePanelOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 text-[12px] font-medium cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Options
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1 rounded-[5px] bg-[#0F4C81] px-2.5 text-[12px] font-semibold text-white cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#E2E2DD] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Left Clean Studio Control Rail */}
      <aside
        className={`print-studio-rail no-print min-h-0 flex-col overflow-y-auto border-r border-[#C9C9C2] bg-white ${
          mobilePanelOpen ? "flex max-h-[60vh] border-b" : "hidden"
        }`}
      >
        {/* Rail Header */}
        <div className="hidden items-center justify-between border-b border-[#E2E2DD] px-4 py-3 lg:flex">
          <div className="min-w-0">
            <p className="truncate font-mono text-[13.5px] font-bold text-[#141517]">{doc.number}</p>
            <p className="truncate text-[11.5px] text-[#5A5F66]">{doc.party_name || "Customer"}</p>
          </div>
          <button
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border border-[#E2E2DD] text-[#5A5F66] hover:bg-[#FAFAF8] hover:text-[#141517] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 p-4">
          {/* Payment Summary Card */}
          <div className="space-y-2.5 rounded-[6px] border border-[#E2E2DD] bg-[#FAFAF8] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5A5F66]">
                {hidePaymentStatus ? `${docTitle} Summary` : "Invoice Status"}
              </span>
              {!hidePaymentStatus && (
                <StatusPill tone={paymentStatusTone(doc.payment_status)}>
                  {paymentStatusLabel(doc.payment_status)}
                </StatusPill>
              )}
            </div>
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-[12px] text-[#5A5F66]">Total</span>
              <span className="text-[17px] font-bold text-[#141517]">{formatInr(ctx.total)}</span>
            </div>
            {!hidePaymentStatus && (
              <>
                <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#E2E2DD]">
                  <div
                    className={`h-full transition-[width] duration-300 ${
                      paidPct >= 100 ? "bg-[#145A32]" : "bg-[#0F4C81]"
                    }`}
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11.5px] tabular-nums">
                  <span className="text-[#145A32] font-medium">Paid {formatInr(ctx.paid)}</span>
                  <span className={ctx.balance > 0 ? "text-[#B42318] font-semibold" : "text-[#5A5F66]"}>
                    Due {formatInr(ctx.balance)}
                  </span>
                </div>
              </>
            )}
            {ctx.balance > 0 && onRecordPayment && (
              <button
                type="button"
                onClick={() => onRecordPayment(doc)}
                className="mt-1 flex h-8 w-full items-center justify-center gap-1.5 rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] text-[12px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
              >
                <IndianRupee className="h-3.5 w-3.5" />
                Record payment
              </button>
            )}
          </div>

          {/* Visual Template Picker */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5A5F66]">
              Template
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "tally", label: "Tally GST" },
                  { id: "modern", label: "Modern" },
                  { id: "boxed", label: "Ruled Box" },
                ] as const
              ).map((t) => {
                const active = template === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => chooseTemplate(t.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-[5px] border p-1.5 transition-colors cursor-pointer ${
                      active
                        ? "border-[#0F4C81] bg-[#EEF3F8] text-[#0F4C81]"
                        : "border-[#E2E2DD] bg-white text-[#4B5057] hover:border-[#C9C9C2]"
                    }`}
                  >
                    <TemplateThumb id={t.id} active={active} />
                    <span className="text-[11px] font-semibold leading-none">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Copy Label */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5A5F66]">
              Copy Label
            </label>
            <select
              value={opts.copyLabel}
              onChange={(e) => setOpts({ ...opts, copyLabel: e.target.value })}
              className="h-8 w-full rounded-[5px] border border-[#C9C9C2] bg-white px-2.5 text-[12px] font-medium text-[#141517]"
            >
              {COPY_LABELS.map((lbl) => (
                <option key={lbl || "none"} value={lbl}>
                  {lbl || "None (blank)"}
                </option>
              ))}
            </select>
          </div>

          {/* Display Toggles */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5A5F66]">
              Display Options
            </p>
            <div className="divide-y divide-[#EFEFEC] rounded-[5px] border border-[#E2E2DD] bg-white">
              {toggleItems.map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between px-3 py-2 text-[12.5px] text-[#22252A] hover:bg-[#FAFAF8]"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={opts[item.key]}
                    onChange={(e) => setOpts({ ...opts, [item.key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Share & Manage */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5A5F66]">
              Share &amp; Actions
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 items-center justify-center gap-1.5 rounded-[5px] border border-[#C3DECB] bg-[#EEF6F0] text-[12px] font-semibold text-[#145A32] hover:bg-[#E1F0E5]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void copySummary()}
                className="flex h-8 items-center justify-center gap-1.5 rounded-[5px] border border-[#E2E2DD] bg-white text-[12px] font-medium text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#145A32]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              {onDuplicate && (
                <button
                  type="button"
                  onClick={() => onDuplicate(doc)}
                  className="flex h-8 items-center justify-center gap-1.5 rounded-[5px] border border-[#E2E2DD] bg-white text-[12px] font-medium text-[#22252A] hover:bg-[#FAFAF8] cursor-pointer"
                >
                  <Files className="h-3.5 w-3.5" />
                  Duplicate
                </button>
              )}
              {!hidePaymentStatus && (
                <Link
                  href="/app/s08-credit"
                  className="flex h-8 items-center justify-center gap-1.5 rounded-[5px] border border-[#E2E2DD] bg-white text-[12px] font-medium text-[#22252A] hover:bg-[#FAFAF8]"
                >
                  <FileMinus2 className="h-3.5 w-3.5" />
                  Credit note
                </Link>
              )}
              {onCancel && doc.state !== "cancelled" && doc.state !== "reversed" && (
                <button
                  type="button"
                  onClick={() => onCancel(doc)}
                  className="col-span-2 flex h-8 items-center justify-center gap-1.5 rounded-[5px] border border-[#F0C9C6] bg-[#FDF2F1] text-[12px] font-semibold text-[#B42318] hover:bg-[#FBE4E2] cursor-pointer"
                >
                  Cancel {docTitle.toLowerCase()}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Primary Print Footer */}
        <div className="border-t border-[#E2E2DD] bg-[#FAFAF8] p-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-[5px] bg-[#0F4C81] text-[13px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </aside>

      {/* Right A4 Desk Canvas */}
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Subtle Zoom Controls */}
        <div className="no-print absolute right-5 top-4 z-10 hidden items-center gap-1 rounded-[5px] border border-[#C9C9C2] bg-white/95 px-1.5 py-1 text-[11.5px] font-semibold text-[#22252A] backdrop-blur-sm sm:flex">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(70, z - 10))}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] hover:bg-[#F6F6F4] cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[40px] text-center tabular-nums">{zoom}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(125, z + 10))}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] hover:bg-[#F6F6F4] cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          {zoom !== 100 && (
            <button
              type="button"
              onClick={() => setZoom(100)}
              className="ml-0.5 rounded-[3px] border border-[#E2E2DD] px-1.5 py-0.5 text-[10.5px] text-[#5A5F66] hover:text-[#141517] cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-8 lg:p-10 print:overflow-visible print:p-0">
          <div
            className="mx-auto origin-top transition-transform duration-150 print:!transform-none"
            style={{ width: "210mm", maxWidth: "100%", transform: zoom === 100 ? undefined : `scale(${zoom / 100})` }}
          >
            <div
              id="invoice-print-sheet"
              className="w-full min-h-[270mm] bg-white p-[10mm] shadow-[0_8px_30px_rgba(20,21,23,0.18)] ring-1 ring-black/5 print:min-h-0 print:p-0 print:shadow-none print:ring-0"
            >
              {template === "tally" && <TallyTemplate c={ctx} />}
              {template === "modern" && <ModernTemplate c={ctx} />}
              {template === "boxed" && <BoxedTemplate c={ctx} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
