"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { BarcodeScannerInput, Code128Preview, QRCodePreview } from "@/components/barcode-widgets";
import { useToast } from "@/components/toast-provider";

interface LabelItem {
  id: string;
  sku: string;
  name: string;
  unit_symbol: string;
  code: string;
}

export default function LabelsScannerPage() {
  const toast = useToast();
  const [items, setItems] = useState<LabelItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [scanResult, setScanResult] = useState<{
    sku: string;
    name: string;
    owned_qty: string;
    unit_symbol: string;
  } | null>(null);
  const [scanMissing, setScanMissing] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/labels")
      .then((r) => r.json())
      .then((j: { items?: LabelItem[] }) => {
        setItems(j.items ?? []);
        if (j.items?.[0]) setSelectedId(j.items[0].id);
      })
      .catch(() => {});
  }, []);

  async function handleScan(code: string) {
    setScanResult(null);
    setScanMissing(null);
    const localHit = items.find(
      (i) =>
        i.code.toLowerCase() === code.toLowerCase() || i.sku.toLowerCase() === code.toLowerCase(),
    );
    if (localHit) toast.success("Code matched", `${localHit.name} (${localHit.sku})`);
    try {
      const r = await fetch(`/api/v1/labels?code=${encodeURIComponent(code)}`);
      const j = (await r.json()) as {
        match?: { sku: string; name: string; owned_qty: string; unit_symbol: string } | null;
      };
      if (j.match) setScanResult(j.match);
      else setScanMissing(code);
    } catch {
      if (!localHit) setScanMissing(code);
    }
  }

  const sel = items.find((i) => i.id === selectedId);

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="I10"
        title="Labels & scanner"
        subtitle="Generate printable QR & Code 128 labels and scan SKUs via camera or keyboard-wedge scanner."
        offlineMode="Local"
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
          >
            <Printer className="h-4 w-4" strokeWidth={1.75} /> Print labels
          </button>
        }
      />

      <div className="space-y-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[var(--shadow-card)] no-print">
        <h2 className="type-subheading">Lookup barcode / QR</h2>
        <BarcodeScannerInput onScan={(c) => void handleScan(c)} />
        {scanResult && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-[14px]">
            <div>
              <p className="font-bold text-[#0F172A]">
                {scanResult.name} ({scanResult.sku})
              </p>
              <p className="font-semibold text-[#11664D] tabular-nums">
                On hand: {formatQtyDisplay(scanResult.owned_qty)} {scanResult.unit_symbol}
              </p>
            </div>
            <div className="flex gap-2">
              <Link
                href="/app/a06-quick"
                className="inline-flex min-h-[40px] items-center rounded-[12px] bg-[#0057A8] px-4 text-[13px] font-semibold text-white"
              >
                Quick entry
              </Link>
              <Link
                href={`/app/i01-balances?q=${encodeURIComponent(scanResult.sku)}`}
                className="inline-flex min-h-[40px] items-center rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#1E293B]"
              >
                View stock
              </Link>
            </div>
          </div>
        )}
        {scanMissing && (
          <div className="rounded-[16px] border border-[#FDE68A] bg-[#FFFBEB] p-4 text-[14px] font-medium text-[#92400E]">
            No item found for code <strong>{scanMissing}</strong>.{" "}
            <Link href="/app/m01-item" className="font-bold underline">
              Create item (M01)
            </Link>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[var(--shadow-card)] no-print">
          <h2 className="type-subheading">Select item for label</h2>
          <select
            aria-label="Select item for label"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="ds-control w-full"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.sku})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[var(--shadow-card)]">
          {sel ? (
            <div className="flex flex-col items-center gap-4 rounded-[16px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6">
              <div className="text-center">
                <p className="text-[17px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  {sel.name}
                </p>
                <p className="mt-0.5 font-mono text-[13px] font-semibold text-[#64748B]">
                  {sel.sku} · {sel.unit_symbol}
                </p>
              </div>
              <QRCodePreview value={sel.code} size={136} />
              <Code128Preview value={sel.code} />
            </div>
          ) : (
            <p className="py-8 text-center text-[14px] font-medium text-[#64748B]">
              Add an item in M01 to preview printable labels.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
