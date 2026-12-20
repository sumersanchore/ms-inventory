"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

const STATES = ["MH", "KA", "GJ", "TN", "DL", "UP", "HR", "TS", "WB", "RJ", "MP", "PN", "KL", "OD", "AP"];

export default function BusinessSetupPage() {
  const router = useRouter();
  const toast = useToast();
  const setupId = useMemo(() => {
    if (typeof window !== "undefined") {
      const saved = window.sessionStorage.getItem("ms_inv_setup_id");
      if (saved) return saved;
      const fresh = crypto.randomUUID();
      window.sessionStorage.setItem("ms_inv_setup_id", fresh);
      return fresh;
    }
    return "00000000-0000-4000-8000-000000000001";
  }, []);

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
      const data = (await res.json()) as { ok?: boolean; message?: string; code?: string };
      if (res.status === 409 && data.code === "COMPANY_ALREADY_EXISTS") {
        toast.info("Workspace already configured", "Redirecting to Dashboard.");
        router.push("/app/a05-overview");
        router.refresh();
        return;
      }
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not save company setup.");
        return;
      }
      window.sessionStorage.removeItem("ms_inv_setup_id");
      toast.success("Company created", "Default warehouse, units, and tax codes provisioned.");
      router.push("/app/a04-checklist");
      router.refresh();
    } catch {
      setError("Network error. Your submission ID is preserved so retrying won't duplicate your company.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        screenId="A03"
        title="Business setup"
        subtitle="Configure your legal business profile, tax defaults, and first warehouse in one atomic step."
        offlineMode="Online"
      />

      {error && (
        <div role="alert" className="mb-4 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] px-4 py-3 text-[13px] text-[#A12222]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:p-6">
        <div>
          <h2 className="text-[15px] font-medium text-[#172B40]">Company identity</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-medium">Legal business name *</label>
              <input required value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Kulkarni Precision Engineering Pvt Ltd" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]" />
            </div>
            <div>
              <label className="block text-[13px] font-medium">Trade name</label>
              <input value={tradeName} onChange={(e) => setTradeName(e.target.value)} placeholder="Optional display name" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]" />
            </div>
            <div>
              <label className="block text-[13px] font-medium">Industry</label>
              <select value={industry} onChange={(e) => setIndustry(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[14px]">
                {["Manufacturing", "Engineering Workshop", "Fabrication", "Industrial Distributor", "Hardware Retail", "MSME Trading"].map((ind) => (
                  <option key={ind}>{ind}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-medium">Registered address *</label>
              <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Plot 42, MIDC Bhosari, Pune" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]" />
            </div>
            <div>
              <label className="block text-[13px] font-medium">State code *</label>
              <select value={stateCode} onChange={(e) => setStateCode(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[14px]">
                {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium">PIN code *</label>
              <input required pattern="\d{6}" maxLength={6} value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="411026" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px] tabular-nums" />
            </div>
            <div>
              <label className="block text-[13px] font-medium">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXXXXXXX" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]" />
            </div>
            <div>
              <label className="block text-[13px] font-medium">Fiscal year start (MM-DD)</label>
              <input value={fiscalStart} onChange={(e) => setFiscalStart(e.target.value)} placeholder="04-01" className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px] font-mono" />
            </div>
          </div>
        </div>

        <div className="border-t border-[#E1E7EF] pt-5">
          <h2 className="text-[15px] font-medium text-[#172B40]">Tax & GST</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-medium">Tax registration</label>
              <select value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as typeof taxStatus)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[14px]">
                <option value="registered">GST Registered</option>
                <option value="unregistered">Unregistered</option>
                <option value="composition">Composition Scheme</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium">GSTIN (optional)</label>
              <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="27AABCK1234F1Z5" maxLength={15} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[14px]" />
            </div>
          </div>
        </div>

        <div className="border-t border-[#E1E7EF] pt-5">
          <h2 className="text-[15px] font-medium text-[#172B40]">Primary warehouse</h2>
          <p className="mt-0.5 text-[12px] text-[#526579]">
            Both a Sellable bin and an Inspection Hold bin will be created automatically.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-medium">Warehouse code *</label>
              <input required value={warehouseCode} onChange={(e) => setWarehouseCode(e.target.value.toUpperCase())} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[14px]" />
            </div>
            <div>
              <label className="block text-[13px] font-medium">Warehouse name *</label>
              <input required value={warehouseName} onChange={(e) => setWarehouseName(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]" />
            </div>
          </div>
        </div>

        <div className="border-t border-[#E1E7EF] pt-5">
          <h2 className="text-[15px] font-medium text-[#172B40]">Optional industrial modules</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {[
              { key: "production", label: "Production & BOM" },
              { key: "job_work", label: "Job Work" },
              { key: "tools", label: "Tools & Maintenance" },
            ].map((m) => (
              <label key={m.key} className="flex items-center gap-2 rounded-[6px] border border-[#E1E7EF] px-3 py-2 text-[13px] cursor-pointer">
                <input type="checkbox" checked={modules.includes(m.key)} onChange={() => toggleModule(m.key)} />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E1E7EF] pt-4">
          <button
            type="submit"
            disabled={busy}
            className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[14px] font-medium text-white hover:bg-[#064B9A] disabled:opacity-50"
          >
            {busy ? "Saving company..." : "Save company"}
          </button>
        </div>
      </form>
    </div>
  );
}
