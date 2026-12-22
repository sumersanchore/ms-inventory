"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useToast } from "@/components/toast-provider";

const STATES = ["MH", "KA", "GJ", "TN", "DL", "UP", "HR", "TS", "WB", "RJ", "MP", "PN", "KL", "OD", "AP"];

export default function BusinessSetupPage() {
  const router = useRouter();
  const toast = useToast();
  const [legalName, setLegalName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [industry, setIndustry] = useState("Manufacturing");
  const [address, setAddress] = useState("");
  const [stateCode, setStateCode] = useState("MH");
  const [pinCode, setPinCode] = useState("");
  const [phone, setPhone] = useState("");
  const [taxStatus, setTaxStatus] = useState<"unregistered" | "registered" | "composition">("registered");
  const [gstin, setGstin] = useState("");
  const [fiscalStart, setFiscalStart] = useState("04-01");
  const [warehouseCode, setWarehouseCode] = useState("MAIN");
  const [warehouseName, setWarehouseName] = useState("Primary Warehouse");
  const [modules, setModules] = useState<string[]>(["production", "job_work", "tools"]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggleModule(mod: string) {
    setModules((prev) => (prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const setupId = window.sessionStorage.getItem("ms_inv_setup_id") ?? crypto.randomUUID();
      window.sessionStorage.setItem("ms_inv_setup_id", setupId);
      const res = await fetch("/api/v1/onboarding/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setupId,
          legalName,
          tradeName: tradeName || undefined,
          industry,
          address,
          stateCode,
          pinCode,
          phone: phone || undefined,
          taxStatus,
          gstin: gstin.trim() || undefined,
          fiscalStart,
          warehouseCode,
          warehouseName,
          enabledModules: modules,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        code?: string;
        errors?: { fieldErrors?: Record<string, string[]> };
      };
      if (res.status === 409 && data.code === "COMPANY_ALREADY_EXISTS") {
        toast.info("Already configured", "Redirecting to Home.");
        router.push("/app/a05-overview");
        router.refresh();
        return;
      }
      if (!res.ok || !data.ok) {
        const firstError = Object.entries(data.errors?.fieldErrors ?? {})[0];
        setError(firstError?.[1][0] ?? data.message ?? "Could not save company setup.");
        if (firstError) document.getElementById(`setup-${firstError[0]}`)?.focus();
        return;
      }
      window.sessionStorage.removeItem("ms_inv_setup_id");
      toast.success("Company created");
      router.push("/app/a04-checklist");
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="type-page-title">Business setup</h1>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="divide-y divide-[#E2E8F0] overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-card)]"
      >
        <section className="space-y-4 p-6">
          <h2 className="type-subheading">Company details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="setup-legalName" className="ds-label">Legal business name *</label>
              <input id="setup-legalName" required value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Company Pvt Ltd" className="ds-control mt-1.5 w-full" />
            </div>
            <div>
              <label htmlFor="setup-tradeName" className="ds-label">Trade name</label>
              <input id="setup-tradeName" value={tradeName} onChange={(e) => setTradeName(e.target.value)} placeholder="Optional" className="ds-control mt-1.5 w-full" />
            </div>
            <div>
              <label htmlFor="setup-industry" className="ds-label">Industry</label>
              <select id="setup-industry" value={industry} onChange={(e) => setIndustry(e.target.value)} className="ds-control mt-1.5 w-full">
                {["Manufacturing", "Engineering Workshop", "Fabrication", "Industrial Distributor", "Hardware Retail", "MSME Trading"].map((ind) => (
                  <option key={ind}>{ind}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="setup-address" className="ds-label">Registered address *</label>
              <input id="setup-address" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city" className="ds-control mt-1.5 w-full" />
            </div>
            <div>
              <label htmlFor="setup-stateCode" className="ds-label">State *</label>
              <select id="setup-stateCode" value={stateCode} onChange={(e) => setStateCode(e.target.value)} className="ds-control mt-1.5 w-full">
                {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="setup-pinCode" className="ds-label">PIN code *</label>
              <input id="setup-pinCode" required pattern="\d{6}" maxLength={6} value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="411026" className="ds-control mt-1.5 w-full tabular-nums" />
            </div>
            <div>
              <label htmlFor="setup-phone" className="ds-label">Phone</label>
              <input id="setup-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91" className="ds-control mt-1.5 w-full" />
            </div>
            <div>
              <label htmlFor="setup-fiscalStart" className="ds-label">Fiscal start (MM-DD)</label>
              <input id="setup-fiscalStart" value={fiscalStart} onChange={(e) => setFiscalStart(e.target.value)} placeholder="04-01" className="ds-control mt-1.5 w-full font-mono" />
            </div>
          </div>
        </section>

        <section className="space-y-4 p-6">
          <h2 className="type-subheading">Tax & GST</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="setup-taxStatus" className="ds-label">Tax registration</label>
              <select id="setup-taxStatus" value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as typeof taxStatus)} className="ds-control mt-1.5 w-full">
                <option value="registered">GST Registered</option>
                <option value="unregistered">Unregistered</option>
                <option value="composition">Composition Scheme</option>
              </select>
            </div>
            <div>
              <label htmlFor="setup-gstin" className="ds-label">GSTIN</label>
              <input id="setup-gstin" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="Optional" maxLength={15} className="ds-control mt-1.5 w-full font-mono" />
            </div>
          </div>
        </section>

        <section className="space-y-4 p-6">
          <h2 className="type-subheading">Primary warehouse</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="setup-warehouseCode" className="ds-label">Warehouse code *</label>
              <input id="setup-warehouseCode" required value={warehouseCode} onChange={(e) => setWarehouseCode(e.target.value.toUpperCase())} className="ds-control mt-1.5 w-full font-mono" />
            </div>
            <div>
              <label htmlFor="setup-warehouseName" className="ds-label">Warehouse name *</label>
              <input id="setup-warehouseName" required value={warehouseName} onChange={(e) => setWarehouseName(e.target.value)} className="ds-control mt-1.5 w-full" />
            </div>
          </div>
        </section>

        <section className="space-y-4 p-6">
          <h2 className="type-subheading">Modules</h2>
          <div className="flex flex-wrap gap-3">
            {[
              { key: "production", label: "Production & BOM" },
              { key: "job_work", label: "Job Work" },
              { key: "tools", label: "Tools & Maintenance" },
            ].map((m) => (
              <label
                key={m.key}
                className="flex min-h-[44px] items-center gap-2.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-[14px] font-semibold text-[#1E293B] hover:border-[#0057A8]/40 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={modules.includes(m.key)}
                  onChange={() => toggleModule(m.key)}
                  className="h-4 w-4 rounded"
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end bg-[#F8FAFC] px-6 py-4">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-6 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Saving..." : "Save company"}
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </form>
    </div>
  );
}
