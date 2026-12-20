"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Compass,
  Factory,
  ReceiptText,
  Warehouse,
  X,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { PageHeader, IconBadge } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

const STATES = ["MH", "KA", "GJ", "TN", "DL", "UP", "HR", "TS", "WB", "RJ", "MP", "PN", "KL", "OD", "AP"];

const BUSINESS_SETUP_STEPS = [
  { id: "step-identity", num: 1, title: "Company identity", desc: "Legal name, industry, address & fiscal year" },
  { id: "step-tax", num: 2, title: "Tax & GST", desc: "Registration status & optional GSTIN" },
  { id: "step-warehouse", num: 3, title: "Primary warehouse", desc: "Auto-creates Sellable & Hold bins" },
  { id: "step-modules", num: 4, title: "Industrial modules", desc: "Production, Job Work & Tools" },
];

const POST_SETUP_ROADMAP = [
  { num: 1, title: "Company profile saved (A03)", detail: "Creates company, default units, tax codes, and Sellable + Hold bins atomically." },
  { num: 2, title: "Confirm warehouse & bins (M07)", detail: "Review bins or add extra storage racks/warehouses." },
  { num: 3, title: "Add your first item (M01)", detail: "Set SKU, base unit, and tracking mode (None / Lot / Serial)." },
  { num: 4, title: "Import spreadsheet (M11 · Optional)", detail: "Bulk upload items, contacts, employees, or openings via CSV/XLSX." },
  { num: 5, title: "Add customers & vendors (M08)", detail: "Link suppliers and customers for orders, bills, and payments." },
  { num: 6, title: "Post opening balances (M12)", detail: "Enter starting stock quantity, unit cost, and AR/AP dues." },
  { num: 7, title: "Review tax & numbering (C03 / C04)", detail: "Confirm GST details and invoice / GRN prefixes." },
];

export default function BusinessSetupPage() {
  const router = useRouter();
  const toast = useToast();
  const [activeStep, setActiveStep] = useState(1);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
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

  function jumpToStep(stepNum: number, sectionId: string) {
    setActiveStep(stepNum);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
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
        toast.info("Workspace already configured", "Redirecting to Dashboard.");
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
    <div className="mx-auto max-w-4xl">
      <PageHeader
        screenId="A03"
        title="Business setup"
        subtitle="Complete all 4 guided setup sections below to create your company, tax defaults, and primary warehouse."
        offlineMode="Online"
        actions={
          <button
            type="button"
            onClick={() => setRoadmapOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 text-[14px] font-semibold text-[#0057A8] hover:bg-[#DBEAFE] cursor-pointer"
          >
            <Compass className="h-4 w-4" strokeWidth={1.75} />
            Setup guide
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
        >
          {error}
        </div>
      )}

      {/* Modal-Format Guided Stepper Card */}
      <div className="overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-panel)]">
        {/* Stepper Guide Header */}
        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {BUSINESS_SETUP_STEPS.map((st) => {
              const active = activeStep === st.num;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => jumpToStep(st.num, st.id)}
                  className={`flex items-start gap-2.5 rounded-[14px] border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#0057A8] bg-[#EFF6FF] shadow-[0_0_0_1px_rgba(0,87,168,0.18)]"
                      : "border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#CBD5E1]"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold ${
                      active ? "bg-[#0057A8] text-white" : "bg-[#F1F5F9] text-[#475569]"
                    }`}
                  >
                    {st.num}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`truncate text-[13px] font-bold ${
                        active ? "text-[#0057A8]" : "text-[#0F172A]"
                      }`}
                    >
                      {st.title}
                    </p>
                    <p className="hidden text-[11px] font-medium leading-snug text-[#64748B] sm:block">
                      {st.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="divide-y divide-[#E2E8F0]">
          {/* Step 1: Company identity */}
          <section
            id="step-identity"
            onFocus={() => setActiveStep(1)}
            className="p-6 sm:p-8 scroll-mt-4"
          >
            <div className="flex items-center gap-3">
              <IconBadge tone="blue" size="md">
                <Building2 className="h-5 w-5" strokeWidth={1.75} />
              </IconBadge>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0057A8]">
                  Step 1 of 4
                </p>
                <h2 className="type-subheading">Company identity</h2>
              </div>
            </div>
            <p className="mt-2 text-[13px] font-medium text-[#64748B]">
              Enter your legal name, registered address, state code, and fiscal year start as they should appear on invoices and challans.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="setup-legalName" className="ds-label">Legal business name *</label>
                <input id="setup-legalName" required value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Kulkarni Precision Engineering Pvt Ltd" className="ds-control mt-1.5 w-full" />
              </div>
              <div>
                <label htmlFor="setup-tradeName" className="ds-label">Trade name</label>
                <input id="setup-tradeName" value={tradeName} onChange={(e) => setTradeName(e.target.value)} placeholder="Optional display name" className="ds-control mt-1.5 w-full" />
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
                <input id="setup-address" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Plot 42, MIDC Bhosari, Pune" className="ds-control mt-1.5 w-full" />
              </div>
              <div>
                <label htmlFor="setup-stateCode" className="ds-label">State code *</label>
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
                <input id="setup-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXXXXXXX" className="ds-control mt-1.5 w-full" />
              </div>
              <div>
                <label htmlFor="setup-fiscalStart" className="ds-label">Fiscal year start (MM-DD)</label>
                <input id="setup-fiscalStart" value={fiscalStart} onChange={(e) => setFiscalStart(e.target.value)} placeholder="04-01" className="ds-control mt-1.5 w-full font-mono" />
              </div>
            </div>
          </section>

          {/* Step 2: Tax & GST */}
          <section
            id="step-tax"
            onFocus={() => setActiveStep(2)}
            className="p-6 sm:p-8 scroll-mt-4"
          >
            <div className="flex items-center gap-3">
              <IconBadge tone="emerald" size="md">
                <ReceiptText className="h-5 w-5" strokeWidth={1.75} />
              </IconBadge>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#11664D]">
                  Step 2 of 4
                </p>
                <h2 className="type-subheading">Tax & GST</h2>
              </div>
            </div>
            <p className="mt-2 text-[13px] font-medium text-[#64748B]">
              Choose your tax registration scheme. You can update GST details anytime later in Company & Tax (C03).
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="setup-taxStatus" className="ds-label">Tax registration</label>
                <select id="setup-taxStatus" value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as typeof taxStatus)} className="ds-control mt-1.5 w-full">
                  <option value="registered">GST Registered</option>
                  <option value="unregistered">Unregistered</option>
                  <option value="composition">Composition Scheme</option>
                </select>
              </div>
              <div>
                <label htmlFor="setup-gstin" className="ds-label">GSTIN (optional)</label>
                <input id="setup-gstin" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="27AABCK1234F1Z5" maxLength={15} className="ds-control mt-1.5 w-full font-mono" />
              </div>
            </div>
          </section>

          {/* Step 3: Primary warehouse */}
          <section
            id="step-warehouse"
            onFocus={() => setActiveStep(3)}
            className="p-6 sm:p-8 scroll-mt-4"
          >
            <div className="flex items-center gap-3">
              <IconBadge tone="amber" size="md">
                <Warehouse className="h-5 w-5" strokeWidth={1.75} />
              </IconBadge>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#92400E]">
                  Step 3 of 4
                </p>
                <h2 className="type-subheading">Primary warehouse</h2>
              </div>
            </div>
            <p className="mt-2 text-[13px] font-medium text-[#64748B]">
              Both a <strong>Sellable bin</strong> and an <strong>Inspection Hold bin</strong> are provisioned automatically under this warehouse.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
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

          {/* Step 4: Optional industrial modules */}
          <section
            id="step-modules"
            onFocus={() => setActiveStep(4)}
            className="p-6 sm:p-8 scroll-mt-4"
          >
            <div className="flex items-center gap-3">
              <IconBadge tone="indigo" size="md">
                <Factory className="h-5 w-5" strokeWidth={1.75} />
              </IconBadge>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#3730A3]">
                  Step 4 of 4
                </p>
                <h2 className="type-subheading">Optional industrial modules</h2>
              </div>
            </div>
            <p className="mt-2 text-[13px] font-medium text-[#64748B]">
              Select the extra workflows your business uses. You can toggle these anytime in Configure Features → Inventory Preferences.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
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

          {/* Footer Submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] px-6 py-5 sm:px-8">
            <p className="text-[13px] font-medium text-[#64748B]">
              Saving provisions your company, default units, tax codes, and bins in one atomic transaction.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-6 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving company..." : "Save company"}
              <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </form>
      </div>

      {/* Full Setup Roadmap Preview Modal */}
      {roadmapOpen && (
        <div
          className="animate-ds-fade fixed inset-0 z-[80] flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setRoadmapOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Complete setup roadmap"
            className="animate-ds-pop flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div className="flex items-center gap-3">
                <IconBadge tone="blue" size="md">
                  <Compass className="h-5 w-5" strokeWidth={1.75} />
                </IconBadge>
                <div>
                  <h2 className="text-[19px] font-bold tracking-[-0.03em] text-[#0F172A]">
                    Complete setup roadmap
                  </h2>
                  <p className="text-[13px] font-medium text-[#64748B]">
                    All 7 onboarding steps from company profile to live stock posting
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close setup roadmap"
                onClick={() => setRoadmapOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-[12px] text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <ol className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-6">
              {POST_SETUP_ROADMAP.map((item) => (
                <li
                  key={item.num}
                  className="flex items-start gap-3.5 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-[var(--shadow-card)]"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${
                      item.num === 1
                        ? "bg-[#0057A8] text-white"
                        : "bg-[#F1F5F9] text-[#475569]"
                    }`}
                  >
                    {item.num}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[14px] font-bold text-[#0F172A]">
                      {item.title}
                      {item.num === 1 && (
                        <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#0057A8]">
                          Current step
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[13px] font-medium text-[#64748B]">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex items-center justify-end border-t border-[#E2E8F0] bg-[#FFFFFF] px-6 py-4">
              <button
                type="button"
                onClick={() => setRoadmapOpen(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white hover:bg-[#005097] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                Got it, continue setup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
