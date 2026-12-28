"use client";

import React, { useEffect, useState } from "react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Sub { state: string; paid_until: string | null; limits: { warehouses?: number; skus?: number; movement_documents?: number } }

export default function PlanCheckoutPage() {
  const toast = useToast();
  const [sub, setSub] = useState<Sub | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/settings").then((r) => r.json()).then((j: { subscription?: Sub }) => setSub(j.subscription ?? null)).catch(() => {});
  }, []);

  async function selectPlan(plan: "monthly_499" | "annual_4999") {
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "checkout_preview", plan }) });
    const j = (await res.json()) as { message?: string };
    setNotice(j.message ?? "Sandbox checkout preview recorded.");
    toast.warning("Sandbox billing mode", "No live charge performed.");
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="C07" title="Plan & checkout" subtitle="One company per subscription. Payment gateway runs in sandbox simulation until live keys are configured." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[13px] text-[#5A5F66]">Current subscription</p>
            <p className="text-[18px] font-semibold mt-0.5 capitalize">{sub?.state ?? "trial"}</p>
          </div>
          <StatusPill tone="success">{sub?.state === "trial" ? "14-day pilot trial" : sub?.state ?? "Active"}</StatusPill>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-[14px]">
          <div className="rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-3.5">Warehouses allowance: <strong className="font-bold text-[#141517]">{sub?.limits?.warehouses ?? 2}</strong></div>
          <div className="rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-3.5">Active SKUs allowance: <strong className="font-bold text-[#141517]">{sub?.limits?.skus ?? 10000}</strong></div>
          <div className="rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] p-3.5">Monthly docs: <strong className="font-bold text-[#141517]">{sub?.limits?.movement_documents ?? 5000}</strong></div>
        </div>
      </div>

      {notice && <div className="rounded-[5px] border border-[#9A5B00]/30 bg-[#FBF5EB] px-4 py-3 text-[13px] text-[#9A5B00]">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-6">
          <h2 className="text-[18px] font-bold tracking-[-0.03em] text-[#141517]">Monthly Pilot Plan</h2>
          <p className="mt-1.5 text-[clamp(1.5rem,1vw+1.1rem,2rem)] font-extrabold tracking-[-0.04em] text-[#141517] tabular-nums">₹499 <span className="text-[14px] font-medium text-[#5A5F66]">/ month + GST</span></p>
          <button type="button" onClick={() => void selectPlan("monthly_499")} className="mt-5 min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Continue to sandbox checkout</button>
        </div>
        <div className="rounded-[6px] border-2 border-[#0F4C81] bg-[#FFFFFF] p-6">
          <h2 className="text-[18px] font-bold tracking-[-0.03em] text-[#141517]">Annual Pilot Plan</h2>
          <p className="mt-1.5 text-[clamp(1.5rem,1vw+1.1rem,2rem)] font-extrabold tracking-[-0.04em] text-[#0F4C81] tabular-nums">₹4,999 <span className="text-[14px] font-medium text-[#5A5F66]">/ year + GST</span></p>
          <button type="button" onClick={() => void selectPlan("annual_4999")} className="mt-5 min-h-[44px] rounded-[5px] bg-[#0F4C81] px-5 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50">Continue to sandbox checkout</button>
        </div>
      </div>
    </div>
  );
}
