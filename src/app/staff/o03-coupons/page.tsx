"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Offer {
  id: string;
  code: string;
  title: string;
  discount_type: string;
  discount_value: string;
  active: boolean;
}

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
    if (r.status === 401 || r.status === 503) {
      setUnauth(true);
      return;
    }
    const j = (await r.json()) as { offers?: Offer[] };
    setRows(j.offers ?? []);
  }, []);

  useScheduledLoad(load);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "offer", code, title, discountType, discountValue }),
    });
    if (!res.ok) {
      toast.error("Failed to publish offer");
      return;
    }
    toast.success("Offer published");
    setCode("");
    setTitle("");
    void load();
  }

  if (unauth) {
    return (
      <div className="rounded-[18px] border border-[#FECACA] bg-[#FEF2F2] p-6 text-[14px]">
        <p className="font-bold text-[#B71C1C]">Super Admin MFA session required</p>
        <Link href="/staff" className="mt-2 inline-block font-semibold text-[#0057A8] underline">
          Sign in with Super Admin MFA first
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        screenId="O03"
        title="Offers & coupons"
        subtitle="Manage audited subscription promo codes."
        offlineMode="Online"
      />
      <form
        onSubmit={publish}
        className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-5 sm:p-6"
      >
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="PILOT20"
          className="ds-control font-mono text-[14px]"
        />
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Launch discount"
          className="ds-control"
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as typeof discountType)}
          className="ds-control"
        >
          <option value="percent">Percent (%)</option>
          <option value="flat_inr">Flat (₹)</option>
        </select>
        <input
          required
          type="number"
          step="0.01"
          min="1"
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          className="ds-control tabular-nums"
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
        >
          Publish offer
        </button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
            <tr>
              <th className="px-5 py-3.5">Code</th>
              <th className="px-5 py-3.5">Title</th>
              <th className="px-5 py-3.5 text-right">Discount</th>
              <th className="px-5 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center font-medium text-[#64748B]">
                  No offers published yet.
                </td>
              </tr>
            ) : (
              rows.map((o) => (
                <tr key={o.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 font-mono text-[13px] font-bold text-[#0F172A]">
                    {o.code}
                  </td>
                  <td className="px-5 py-3.5 font-medium">{o.title}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-semibold">
                    {o.discount_value} {o.discount_type === "percent" ? "%" : "₹"}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone="success">Active</StatusPill>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
