"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { PageHeader, formatQtyDisplay } from "@/components/primitives";
import { BarcodeScannerInput, Code128Preview, QRCodePreview } from "@/components/barcode-widgets";
import { useToast } from "@/components/toast-provider";

interface LabelItem { id: string; sku: string; name: string; unit_symbol: string; code: string }

export default function LabelsScannerPage() {
  const toast = useToast();
  const [items, setItems] = useState<LabelItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [scanResult, setScanResult] = useState<{ sku: string; name: string; owned_qty: string; unit_symbol: string } | null>(null);
  const [scanMissing, setScanMissing] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/labels").then((r) => r.json()).then((j: { items?: LabelItem[] }) => {
      setItems(j.items ?? []);
      if (j.items?.[0]) setSelectedId(j.items[0].id);
    }).catch(() => {});
  }, []);

  async function handleScan(code: string) {
    setScanResult(null);
    setScanMissing(null);
    const localHit = items.find((i) => i.code.toLowerCase() === code.toLowerCase() || i.sku.toLowerCase() === code.toLowerCase());
    if (localHit) toast.success("Code matched", `${localHit.name} (${localHit.sku})`);
    try {
      const r = await fetch(`/api/v1/labels?code=${encodeURIComponent(code)}`);
      const j = (await r.json()) as { match?: { sku: string; name: string; owned_qty: string; unit_symbol: string } | null };
      if (j.match) setScanResult(j.match);
      else setScanMissing(code);
    } catch {
      if (!localHit) setScanMissing(code);
    }
  }

  const sel = items.find((i) => i.id === selectedId);

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="I10"
        title="Labels & scanner"
        subtitle="Generate printable QR & Code 128 labels and scan SKUs via camera or keyboard-wedge scanner."
        offlineMode="Local"
        actions={
          <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">
            <Printer className="h-4 w-4" /> Print labels
          </button>
        }
      />

      <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3 no-print">
        <h2 className="text-[15px] font-medium">Lookup barcode / QR</h2>
        <BarcodeScannerInput onScan={(c) => void handleScan(c)} />
        {scanResult && (
          <div className="rounded-[6px] border border-[#11664D]/25 bg-[#E8F5F0] p-3 text-[13px] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[#172B40]">{scanResult.name} ({scanResult.sku})</p>
              <p className="text-[#11664D] tabular-nums">On hand: {formatQtyDisplay(scanResult.owned_qty)} {scanResult.unit_symbol}</p>
            </div>
            <div className="flex gap-2">
              <Link href="/app/a06-quick" className="rounded bg-[#0859B6] px-3 py-1.5 text-[12px] font-medium text-white">Quick entry</Link>
              <Link href={`/app/i01-balances?q=${encodeURIComponent(scanResult.sku)}`} className="rounded border border-[#E1E7EF] bg-white px-3 py-1.5 text-[12px]">View stock</Link>
            </div>
          </div>
        )}
        {scanMissing && (
          <div className="rounded-[6px] border border-[#A15C05]/25 bg-[#FFF5E5] p-3 text-[13px] text-[#A15C05]">
            No item found for code <strong>{scanMissing}</strong>. <Link href="/app/m01-item" className="underline font-medium">Create item (M01)</Link>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5 space-y-3 no-print">
          <h2 className="text-[15px] font-medium">Select item for label</h2>
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">
            {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
          </select>
        </div>

        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-6">
          {sel ? (
            <div className="flex flex-col items-center gap-4 border border-dashed border-slate-300 p-5 rounded-[6px]">
              <div className="text-center">
                <p className="text-[15px] font-semibold text-[#172B40]">{sel.name}</p>
                <p className="font-mono text-[12px] text-[#526579]">{sel.sku} · {sel.unit_symbol}</p>
              </div>
              <QRCodePreview value={sel.code} size={136} />
              <Code128Preview value={sel.code} />
            </div>
          ) : (
            <p className="text-center text-[13px] text-[#526579]">Add an item in M01 to preview printable labels.</p>
          )}
        </div>
      </div>
    </div>
  );
}
