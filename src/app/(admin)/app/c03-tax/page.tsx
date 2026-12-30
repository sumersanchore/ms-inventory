"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";
import { isSampleModeEnabled } from "@/client/sample-mode";

const GST_STATES: { code: string; name: string }[] = [
  { code: "01", name: "Jammu & Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra & Nagar Haveli and Daman & Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman & Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
];

interface SettingsPayload {
  company?: { legal_name: string };
  settings?: {
    trade_name?: string | null;
    tax_status: "unregistered" | "registered" | "composition";
    gstin: string | null;
    fiscal_start: string;
    state_code: string | null;
    address?: string | null;
    pin_code?: string | null;
    phone?: string | null;
    email?: string | null;
    preferences?: {
      billing?: {
        bankName?: string;
        bankAccountNo?: string;
        bankIfsc?: string;
        bankBranch?: string;
        upiId?: string;
        invoiceTerms?: string;
      };
    };
  };
}

export default function CompanyTaxPage() {
  const toast = useToast();
  const [legalName, setLegalName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [taxStatus, setTaxStatus] = useState<"unregistered" | "registered" | "composition">("registered");
  const [gstin, setGstin] = useState("");
  const [fiscalStart, setFiscalStart] = useState("04-01");
  const [stateCode, setStateCode] = useState("24");
  const [address, setAddress] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountNo, setBankAccountNo] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [upiId, setUpiId] = useState("");
  const [invoiceTerms, setInvoiceTerms] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/v1/settings")
      .then((r) => r.json())
      .then((j: SettingsPayload) => {
        if (j.company) setLegalName(j.company.legal_name);
        if (j.settings) {
          setTradeName(j.settings.trade_name ?? "");
          setTaxStatus(j.settings.tax_status);
          setGstin(j.settings.gstin ?? "");
          setFiscalStart(j.settings.fiscal_start ?? "04-01");
          setStateCode(j.settings.state_code && /^\d{2}$/.test(j.settings.state_code) ? j.settings.state_code : "24");
          setAddress(j.settings.address ?? "");
          setPinCode(j.settings.pin_code ?? "");
          setPhone(j.settings.phone ?? "");
          setEmail(j.settings.email ?? "");
          const b = j.settings.preferences?.billing;
          if (b) {
            setBankName(b.bankName ?? "");
            setBankAccountNo(b.bankAccountNo ?? "");
            setBankIfsc(b.bankIfsc ?? "");
            setBankBranch(b.bankBranch ?? "");
            setUpiId(b.upiId ?? "");
            setInvoiceTerms(b.invoiceTerms ?? "");
          }
        }
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (isSampleModeEnabled()) {
      toast.info(
        "Sample Preview Mode is ON",
        "Turn Sample OFF before saving real company, GST, bank, or UPI settings.",
      );
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/v1/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "tax",
          legalName,
          tradeName,
          taxStatus,
          gstin,
          fiscalStart,
          stateCode,
          address,
          pinCode,
          phone,
          email,
          bankName,
          bankAccountNo,
          bankIfsc,
          bankBranch,
          upiId,
          invoiceTerms,
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save company profile");
        return;
      }
      toast.success("Company, tax & bank details saved", "Printed invoices will use these details automatically.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        screenId="C03"
        title="Company, tax & bank settings"
        subtitle="Used across GST calculation (CGST/SGST vs IGST) and printed A4 invoices."
        offlineMode="Online"
      />

      <form onSubmit={save} className="space-y-4">
        {/* Identity & GST */}
        <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-5">
          <h2 className="mb-3 border-b border-[#EFEFEC] pb-2 text-[14px] font-semibold text-[#141517]">
            Business Identity &amp; GST
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Legal business name *</label>
              <input required value={legalName} onChange={(e) => setLegalName(e.target.value)} className="mt-1 ds-control w-full text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Trade / Display name</label>
              <input value={tradeName} onChange={(e) => setTradeName(e.target.value)} placeholder="Shown on invoice header" className="mt-1 ds-control w-full text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Tax status</label>
              <select value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as typeof taxStatus)} className="mt-1 ds-control w-full text-[13px]">
                <option value="registered">GST Registered</option>
                <option value="unregistered">Unregistered</option>
                <option value="composition">Composition</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">GSTIN</label>
              <input
                value={gstin}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setGstin(val);
                  if (/^\d{2}/.test(val)) setStateCode(val.slice(0, 2));
                }}
                maxLength={15}
                placeholder="24AABCS1429B1Z5"
                className="mt-1 ds-control w-full font-mono text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">State (GST code)</label>
              <select value={stateCode} onChange={(e) => setStateCode(e.target.value)} className="mt-1 ds-control w-full text-[13px]">
                {GST_STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Fiscal year start (MM-DD)</label>
              <input value={fiscalStart} onChange={(e) => setFiscalStart(e.target.value)} className="mt-1 ds-control w-full font-mono text-[13px]" />
            </div>
          </div>
        </section>

        {/* Address & Contact */}
        <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-5">
          <h2 className="mb-3 border-b border-[#EFEFEC] pb-2 text-[14px] font-semibold text-[#141517]">
            Address &amp; Contact
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-[#141517]">Registered address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Plot / Street / Area / City" className="mt-1 ds-control w-full text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">PIN code</label>
              <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} maxLength={10} placeholder="382445" className="mt-1 ds-control w-full font-mono text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" className="mt-1 ds-control w-full text-[13px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-[#141517]">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="billing@company.com" className="mt-1 ds-control w-full text-[13px]" />
            </div>
          </div>
        </section>

        {/* Bank Account & UPI */}
        <section className="rounded-[6px] border border-[#E2E2DD] bg-white p-5">
          <h2 className="mb-3 border-b border-[#EFEFEC] pb-2 text-[14px] font-semibold text-[#141517]">
            Bank Details &amp; UPI (Printed on Invoices)
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Bank name</label>
              <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. HDFC Bank" className="mt-1 ds-control w-full text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Branch</label>
              <input value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} placeholder="e.g. Vatva GIDC, Ahmedabad" className="mt-1 ds-control w-full text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">Account number</label>
              <input value={bankAccountNo} onChange={(e) => setBankAccountNo(e.target.value)} placeholder="50200012345678" className="mt-1 ds-control w-full font-mono text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#141517]">IFSC code</label>
              <input value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())} placeholder="HDFC0001234" className="mt-1 ds-control w-full font-mono text-[13px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-[#141517]">UPI ID</label>
              <input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="company@okhdfcbank" className="mt-1 ds-control w-full font-mono text-[13px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-[#141517]">Default invoice terms</label>
              <textarea
                rows={2}
                value={invoiceTerms}
                onChange={(e) => setInvoiceTerms(e.target.value)}
                placeholder="e.g. Goods once sold will not be taken back. Interest @ 18% p.a. after due date."
                className="mt-1 w-full rounded-[5px] border border-[#E2E2DD] p-2.5 text-[13px] text-[#141517] focus:border-[#0F4C81] focus:outline-none"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-[5px] bg-[#0F4C81] px-5 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving…" : "Save company profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
