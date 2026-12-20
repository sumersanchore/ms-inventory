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
    <div className="space-y-5">
      <PageHeader screenId="C07" title="Plan & checkout" subtitle="One company per subscription. Payment gateway runs in sandbox simulation until live keys are configured." offlineMode="Online" />
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[13px] text-[#526579]">Current subscription</p>
            <p className="text-[18px] font-semibold mt-0.5 capitalize">{sub?.state ?? "trial"}</p>
          </div>
          <StatusPill tone="success">{sub?.state === "trial" ? "14-day pilot trial" : sub?.state ?? "Active"}</StatusPill>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-[13px]">
          <div className="rounded bg-[#F5F7FA] p-3">Warehouses allowance: <strong>{sub?.limits?.warehouses ?? 2}</strong></div>
          <div className="rounded bg-[#F5F7FA] p-3">Active SKUs allowance: <strong>{sub?.limits?.skus ?? 10000}</strong></div>
          <div className="rounded bg-[#F5F7FA] p-3">Monthly docs: <strong>{sub?.limits?.movement_documents ?? 5000}</strong></div>
        </div>
      </div>

      {notice && <div className="rounded-[6px] border border-[#A15C05]/30 bg-[#FFF5E5] px-4 py-3 text-[13px] text-[#A15C05]">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-5">
          <h2 className="text-[16px] font-semibold">Monthly Pilot Plan</h2>
          <p className="mt-1 text-[24px] font-semibold tabular-nums">₹499 <span className="text-[13px] font-normal text-[#526579]">/ month + GST</span></p>
          <button type="button" onClick={() => void selectPlan("monthly_499")} className="mt-4 h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Continue to sandbox checkout</button>
        </div>
        <div className="rounded-[6px] border border-[#0859B6] bg-white p-5">
          <h2 className="text-[16px] font-semibold">Annual Pilot Plan</h2>
          <p className="mt-1 text-[24px] font-semibold tabular-nums">₹4,999 <span className="text-[13px] font-normal text-[#526579]">/ year + GST</span></p>
          <button type="button" onClick={() => void selectPlan("annual_4999")} className="mt-4 h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Continue to sandbox checkout</button>
        </div>
      </div>
    </div>
  );
}
