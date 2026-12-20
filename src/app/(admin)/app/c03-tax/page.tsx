"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

export default function CompanyTaxPage() {
  const toast = useToast();
  const [legalName, setLegalName] = useState("");
  const [taxStatus, setTaxStatus] = useState<"unregistered" | "registered" | "composition">("registered");
  const [gstin, setGstin] = useState("");
  const [fiscalStart, setFiscalStart] = useState("04-01");
  const [stateCode, setStateCode] = useState("MH");

  useEffect(() => {
    fetch("/api/v1/settings").then((r) => r.json()).then((j: { company?: { legal_name: string }; settings?: { tax_status: typeof taxStatus; gstin: string | null; fiscal_start: string; state_code: string | null } }) => {
      if (j.company) setLegalName(j.company.legal_name);
      if (j.settings) {
        setTaxStatus(j.settings.tax_status);
        setGstin(j.settings.gstin ?? "");
        setFiscalStart(j.settings.fiscal_start ?? "04-01");
        setStateCode(j.settings.state_code ?? "MH");
      }
    }).catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "tax", legalName, taxStatus, gstin, fiscalStart, stateCode }) });
    if (!res.ok) { toast.error("Failed to save tax profile"); return; }
    toast.success("Company & tax profile updated");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader screenId="C03" title="Company & tax settings" subtitle="Update legal name, GST registration, state code, and fiscal year start." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="block text-[13px] font-bold text-[#0F172A]">Legal business name *</label><input required value={legalName} onChange={(e) => setLegalName(e.target.value)} className="mt-1 ds-control w-full text-[14px]" /></div>
        <div><label className="block text-[13px] font-bold text-[#0F172A]">Tax status</label><select value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as typeof taxStatus)} className="mt-1 ds-control w-full text-[14px]"><option value="registered">GST Registered</option><option value="unregistered">Unregistered</option><option value="composition">Composition</option></select></div>
        <div><label className="block text-[13px] font-bold text-[#0F172A]">GSTIN</label><input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[#E2E8F0] px-3.5 font-mono text-[14px] font-medium" /></div>
        <div><label className="block text-[13px] font-bold text-[#0F172A]">State code</label><input maxLength={2} value={stateCode} onChange={(e) => setStateCode(e.target.value.toUpperCase())} className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[#E2E8F0] px-3.5 font-mono text-[14px] font-medium" /></div>
        <div><label className="block text-[13px] font-bold text-[#0F172A]">Fiscal start (MM-DD)</label><input value={fiscalStart} onChange={(e) => setFiscalStart(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[#E2E8F0] px-3.5 font-mono text-[14px] font-medium" /></div>
        <div className="sm:col-span-2 flex justify-end"><button type="submit" className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Save tax profile</button></div>
      </form>
    </div>
  );
}
