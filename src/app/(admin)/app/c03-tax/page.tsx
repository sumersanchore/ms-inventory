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
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader screenId="C03" title="Company & tax settings" subtitle="Update legal name, GST registration, state code, and fiscal year start." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-4 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="block text-[13px] font-medium">Legal business name *</label><input required value={legalName} onChange={(e) => setLegalName(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Tax status</label><select value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as typeof taxStatus)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="registered">GST Registered</option><option value="unregistered">Unregistered</option><option value="composition">Composition</option></select></div>
        <div><label className="block text-[13px] font-medium">GSTIN</label><input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">State code</label><input maxLength={2} value={stateCode} onChange={(e) => setStateCode(e.target.value.toUpperCase())} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" /></div>
        <div><label className="block text-[13px] font-medium">Fiscal start (MM-DD)</label><input value={fiscalStart} onChange={(e) => setFiscalStart(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" /></div>
        <div className="sm:col-span-2 flex justify-end"><button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">Save tax profile</button></div>
      </form>
    </div>
  );
}
