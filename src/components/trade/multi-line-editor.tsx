"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatInr } from "@/components/primitives";

export interface TradeItemOption {
  id: string;
  name?: string;
  sku?: string;
  sales_rate?: string | null;
  purchase_rate?: string | null;
  tax_rate?: string | null;
}

export interface TradeLineDraft {
  uid: string;
  itemId: string;
  qty: string;
  rate: string;
  taxRate: string;
}

const TAX_SLABS = ["0", "5", "12", "18", "28"];

export function newTradeLine(): TradeLineDraft {
  return {
    uid: Math.random().toString(36).slice(2, 9),
    itemId: "",
    qty: "",
    rate: "",
    taxRate: "18",
  };
}

export function calcTradeLinesTotals(lines: TradeLineDraft[]) {
  let taxable = 0;
  let tax = 0;
  for (const l of lines) {
    const net = (Number(l.qty) || 0) * (Number(l.rate) || 0);
    const t = net * ((Number(l.taxRate) || 0) / 100);
    taxable += net;
    tax += t;
  }
  return { taxable, tax, total: taxable + tax };
}

/**
 * Shared compact multi-line items editor used by Quotes, Sales Orders, and Purchase Orders.
 */
export function MultiLineEditor({
  items,
  lines,
  onChange,
  rateField,
}: {
  items: TradeItemOption[];
  lines: TradeLineDraft[];
  onChange: (next: TradeLineDraft[]) => void;
  rateField: "sales_rate" | "purchase_rate";
}) {
  function patchLine(uid: string, patch: Partial<TradeLineDraft>) {
    onChange(lines.map((l) => (l.uid === uid ? { ...l, ...patch } : l)));
  }

  function selectItem(uid: string, itemId: string) {
    const found = items.find((i) => i.id === itemId);
    const savedRate = found?.[rateField];
    patchLine(uid, {
      itemId,
      rate: savedRate ? String(Number(savedRate)) : "",
      taxRate: found?.tax_rate ? String(Number(found.tax_rate)) : "18",
    });
  }

  const totals = calcTradeLinesTotals(lines);

  return (
    <div className="space-y-2 rounded-[6px] border border-[#E2E2DD] bg-[#FAFAF8] p-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold text-[#141517]">
          Line Items ({lines.length})
        </span>
        <button
          type="button"
          onClick={() => onChange([...lines, newTradeLine()])}
          className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#C9C9C2] bg-white px-2.5 text-[11.5px] font-semibold text-[#0F4C81] hover:bg-[#EEF3F8] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add item
        </button>
      </div>

      <div className="space-y-2">
        {lines.map((l) => {
          const lineNet = (Number(l.qty) || 0) * (Number(l.rate) || 0);
          const lineTotal = lineNet * (1 + (Number(l.taxRate) || 0) / 100);
          return (
            <div
              key={l.uid}
              className="grid grid-cols-12 gap-2 rounded-[5px] border border-[#E2E2DD] bg-white p-2.5 items-end"
            >
              <div className="col-span-12 sm:col-span-5">
                <label className="mb-1 block text-[10.5px] font-semibold text-[#5A5F66]">Item</label>
                <select
                  value={l.itemId}
                  onChange={(e) => selectItem(l.uid, e.target.value)}
                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] bg-white px-2 text-[12.5px] text-[#141517]"
                >
                  <option value="">Choose item…</option>
                  {items.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                      {opt.sku ? ` (${opt.sku})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-semibold text-[#5A5F66]">Qty</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={l.qty}
                  onChange={(e) => patchLine(l.uid, { qty: e.target.value })}
                  placeholder="0"
                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] px-2 text-right text-[12.5px] tabular-nums"
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-semibold text-[#5A5F66]">Rate (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={l.rate}
                  onChange={(e) => patchLine(l.uid, { rate: e.target.value })}
                  placeholder="0.00"
                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] px-2 text-right text-[12.5px] tabular-nums"
                />
              </div>

              <div className="col-span-3 sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-semibold text-[#5A5F66]">GST %</label>
                <select
                  value={l.taxRate}
                  onChange={(e) => patchLine(l.uid, { taxRate: e.target.value })}
                  className="h-8 w-full rounded-[4px] border border-[#E2E2DD] bg-white px-1.5 text-[12.5px]"
                >
                  {TAX_SLABS.map((t) => (
                    <option key={t} value={t}>
                      {t}%
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-1 flex justify-end">
                {lines.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove line"
                    onClick={() => onChange(lines.filter((x) => x.uid !== l.uid))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-[#5A5F66] hover:bg-[#FDF2F1] hover:text-[#B42318] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="col-span-12 flex justify-end text-[11px] text-[#5A5F66] tabular-nums">
                Line total (incl. GST):{" "}
                <strong className="ml-1 text-[#141517]">{formatInr(lineTotal)}</strong>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-1 border-t border-[#E2E2DD] pt-2 text-[12.5px] tabular-nums">
        <div className="flex justify-between text-[#5A5F66]">
          <span>Taxable</span>
          <span className="font-medium text-[#141517]">{formatInr(totals.taxable)}</span>
        </div>
        <div className="flex justify-between text-[#5A5F66]">
          <span>GST</span>
          <span className="font-medium text-[#141517]">{formatInr(totals.tax)}</span>
        </div>
        <div className="flex justify-between border-t border-[#E2E2DD] pt-1 text-[14px] font-bold text-[#141517]">
          <span>Estimated Total</span>
          <span>{formatInr(totals.total)}</span>
        </div>
      </div>
    </div>
  );
}
