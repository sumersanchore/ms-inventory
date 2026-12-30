"use client";

import React, { useCallback, useState } from "react";
import { Eye, MessageCircle } from "lucide-react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatQtyDisplay } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";
import { InvoicePrintModal, type CompanyPrintInfo, type InvoiceDocView } from "@/components/sales/invoice-print-view";
import { whatsAppShareUrl } from "@/lib/domain/invoice-helpers";

interface Opt { id: string; name?: string; supplier?: boolean }
interface Order { doc_id: string; number: string; processor_name: string; item_name: string; operation_name: string; sent_qty: string; pending_qty: string; processing_rate?: string; business_date?: string; state: string }

export default function JobWorkOutwardPage() {
  const toast = useToast();
  const [company, setCompany] = useState<CompanyPrintInfo | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [previewDoc, setPreviewDoc] = useState<InvoiceDocView | null>(null);
  const [processors, setProcessors] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [items, setItems] = useState<Opt[]>([]);
  const [processorPartyId, setProcessorPartyId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("");
  const [operationName, setOperationName] = useState("");
  const [processingRate, setProcessingRate] = useState("0");

  const load = useCallback(async () => {
    const [jr, br] = await Promise.all([fetch("/api/v1/jobwork"), fetch("/api/v1/meta/bootstrap")]);
    const jj = (await jr.json()) as { orders?: Order[] };
    const bj = (await br.json()) as { legalName?: string; settings?: CompanyPrintInfo; parties?: Opt[]; warehouses?: Opt[]; items?: Opt[] };
    if (bj.settings || bj.legalName) {
      setCompany({
        legal_name: bj.legalName ?? "Your Company",
        ...(bj.settings ?? {}),
      });
    }
    setOrders(jj.orders ?? []);
    const s = (bj.parties ?? []).filter((p) => p.supplier);
    setProcessors(s);
    setWarehouses(bj.warehouses ?? []);
    setItems(bj.items ?? []);
    if (s[0] && !processorPartyId) setProcessorPartyId(s[0].id);
    if (bj.warehouses?.[0] && !warehouseId) setWarehouseId(bj.warehouses[0].id);
    if (bj.items?.[0] && !itemId) setItemId(bj.items[0].id);
  }, [processorPartyId, warehouseId, itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/jobwork", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send", processorPartyId, warehouseId, itemId, qty, operationName, processingRate }) });
    const j = (await res.json()) as { ok?: boolean; number?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Challan failed", j.message); return; }
    toast.success("Outward challan issued", j.number);
    void load();
  }

  function openChallan(o: Order) {
    const qty = Number(o.sent_qty) || 0;
    const rate = Number(o.processing_rate ?? 0) || 0;
    const net = qty * rate;
    setPreviewDoc({
      id: o.doc_id,
      kind: "job_work",
      state: o.state,
      number: o.number,
      business_date: o.business_date || new Date().toISOString().slice(0, 10),
      party_name: o.processor_name,
      snapshot: {
        net: net.toFixed(2),
        tax: "0.00",
        total: net.toFixed(2),
        notes: `Operation: ${o.operation_name}. Pending return: ${formatQtyDisplay(o.pending_qty)}.`,
      },
      lines: [
        {
          item_name: `${o.item_name} (${o.operation_name})`,
          qty: o.sent_qty,
          rate: rate.toFixed(2),
          net: net.toFixed(2),
          tax: "0.00",
          tax_rate: "0",
        },
      ],
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="J01" title="Job work outward challan" subtitle="Move company-owned material into vendor custody while preserving ownership value." offlineMode="Queue" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6 sm:grid-cols-2 xl:grid-cols-3">
        <select required value={processorPartyId} onChange={(e) => setProcessorPartyId(e.target.value)} className="ds-control text-[14px]">{processors.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="ds-control text-[14px]">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input required type="number" step="0.01" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="ds-control text-[14px]" />
        <input required value={operationName} onChange={(e) => setOperationName(e.target.value)} placeholder="Operation (e.g. Grinding, Plating)" className="ds-control text-[14px]" />
        <input type="number" step="0.01" min="0" value={processingRate} onChange={(e) => setProcessingRate(e.target.value)} placeholder="Processing rate (₹/unit)" className="ds-control text-[14px]" />
        <button type="submit" disabled={!processorPartyId || !itemId} className="min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50 sm:col-span-2 xl:col-span-3 sm:justify-self-end">Issue challan</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[12px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]"><tr><th className="px-5 py-3.5">Challan</th><th className="px-5 py-3.5">Processor</th><th className="px-5 py-3.5">Material</th><th className="px-5 py-3.5 text-right">Sent</th><th className="px-5 py-3.5 text-right">Pending</th><th className="px-5 py-3.5">State</th><th className="px-5 py-3.5 text-right">Share</th></tr></thead>
          <tbody className="divide-y divide-[#E2E2DD]">
            {orders.length === 0 ? <tr><td colSpan={7} className="px-5 py-10 text-center font-medium text-[#5A5F66]">No outward challans issued yet.</td></tr> : orders.map((o) => {
              const waText = [
                company?.trade_name || company?.legal_name ? `*${company.trade_name || company.legal_name}*` : "",
                `Processor: ${o.processor_name}`,
                `Job Work Challan: *${o.number}*`,
                `Item: ${o.item_name} (${o.operation_name})`,
                `Sent: ${formatQtyDisplay(o.sent_qty)} | Pending: ${formatQtyDisplay(o.pending_qty)}`,
              ].filter(Boolean).join("\n");
              return (
                <tr key={o.doc_id} onClick={() => openChallan(o)} className="cursor-pointer hover:bg-[#FAFAF8] transition-colors">
                  <td className="px-5 py-3.5 font-mono text-[12px] font-bold text-[#0F4C81]">{o.number}</td>
                  <td className="px-5 py-3.5">{o.processor_name}</td>
                  <td className="px-5 py-3.5 font-medium">{o.item_name}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{formatQtyDisplay(o.sent_qty)}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-medium">{formatQtyDisplay(o.pending_qty)}</td>
                  <td className="px-5 py-3.5"><StatusPill tone={o.state === "closed" ? "success" : "warning"}>{o.state}</StatusPill></td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openChallan(o)} className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#E2E2DD] bg-white px-2 text-[11.5px] font-medium text-[#22252A] hover:bg-[#F6F6F4] cursor-pointer">
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <a href={whatsAppShareUrl("", waText)} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#C3DECB] bg-[#EEF6F0] px-2 text-[11.5px] font-semibold text-[#145A32] hover:bg-[#E1F0E5]">
                        <MessageCircle className="h-3.5 w-3.5" /> Share
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <InvoicePrintModal
        doc={previewDoc}
        company={company}
        docTitle="Job Work Challan"
        hidePaymentStatus
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
