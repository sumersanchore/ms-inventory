"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Offer { id: string; code: string; title: string; discount_type: string; discount_value: string; active: boolean }

export default function StaffOffersPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Offer[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat_inr">("percent");
  const [discountValue, setDiscountValue] = useState("10");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/staff");
    if (r.status === 401) { setUnauth(true); return; }
    const j = (await r.json()) as { offers?: Offer[] };
    setRows(j.offers ?? []);
  }, []);

  useScheduledLoad(load);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "offer", code, title, discountType, discountValue }) });
    if (!res.ok) { toast.error("Failed to publish offer"); return; }
    toast.success("Offer published");
    setCode("");
    setTitle("");
    void load();
  }

  if (unauth) return <Link href="/staff" className="text-[#0859B6] underline text-[13px]">Sign in with Staff MFA first →</Link>;

  return (
    <div className="space-y-5">
      <PageHeader screenId="O03" title="Offers & coupons" subtitle="Manage audited subscription promo codes." offlineMode="Online" />
      <form onSubmit={publish} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-5">
        <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="PILOT20" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Launch discount" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <select value={discountType} onChange={(e) => setDiscountType(e.target.value as typeof discountType)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="percent">Percent (%)</option><option value="flat_inr">Flat (₹)</option></select>
        <input required type="number" step="0.01" min="1" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" className="h-10 rounded-[6px] bg-[#14263D] px-4 text-[13px] font-medium text-white">Publish offer</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Title</th><th className="px-4 py-2.5 text-right">Discount</th><th className="px-4 py-2.5">Status</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rows.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#526579]">No offers published yet.</td></tr> : rows.map((o) => (
              <tr key={o.id}><td className="px-4 py-2.5 font-mono text-[12px] font-medium">{o.code}</td><td className="px-4 py-2.5">{o.title}</td><td className="px-4 py-2.5 text-right tabular-nums">{o.discount_value} {o.discount_type === "percent" ? "%" : "₹"}</td><td className="px-4 py-2.5"><StatusPill tone="success">Active</StatusPill></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
